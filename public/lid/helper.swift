// Clamshell lid helper.
// Reads this MacBook's lid angle and shares it with the Clamshell website over
// http://127.0.0.1:4848/lid (server-sent events), so the online copy can use a real hinge.
// It only listens on this computer, and only Clamshell's own pages may read it.
//
// The hinge sensor is an Apple SPU HID device (vendor 0x05AC, product 0x8104,
// usage page 0x20 "sensor", usage 0x8A "orientation"); feature report 1 carries the angle.
import Foundation
import IOKit.hid
import Network

setvbuf(stdout, nil, _IOLBF, 0)

let port: UInt16 = 4848
let sites = ["https://web-production-a01fb379.up.railway.app"]

func allowed(_ origin: String?) -> Bool {
  guard let origin = origin else { return true }  // not a browser page (curl, for example)
  return sites.contains(origin) || origin.hasPrefix("http://localhost:") || origin.hasPrefix("http://127.0.0.1:")
}

// ---------- the sensor ----------

let manager = IOHIDManagerCreate(kCFAllocatorDefault, IOOptionBits(kIOHIDOptionsTypeNone))
IOHIDManagerSetDeviceMatching(manager, [
  kIOHIDVendorIDKey: 0x05AC, kIOHIDProductIDKey: 0x8104,
  kIOHIDPrimaryUsagePageKey: 0x0020, kIOHIDPrimaryUsageKey: 0x008A,
] as CFDictionary)
IOHIDManagerOpen(manager, IOOptionBits(kIOHIDOptionsTypeNone))

let device = (IOHIDManagerCopyDevices(manager) as? Set<IOHIDDevice>)?.first
if device == nil {
  print("")
  print("  This Mac has no lid-angle sensor Clamshell can read.")
  print("  It needs a MacBook Pro from 2019 or later, or an Apple-silicon MacBook Air.")
  print("  The website will say so too. You can still use it with the arrow keys.")
  print("")
}

func readAngle() -> Int? {
  guard let device = device else { return nil }
  var report = [UInt8](repeating: 0, count: 8)
  var length = CFIndex(report.count)
  guard IOHIDDeviceGetReport(device, kIOHIDReportTypeFeature, 1, &report, &length) == kIOReturnSuccess, length >= 3 else { return nil }
  return Int(UInt16(report[1]) | (UInt16(report[2]) << 8))
}

// ---------- the server ----------

let queue = DispatchQueue(label: "clamshell.lid")
var clients: [NWConnection] = []
var last = readAngle() ?? -1

func drop(_ c: NWConnection) {
  clients.removeAll { $0 === c }
  c.cancel()
}

func send(_ c: NWConnection, _ text: String, then: (() -> Void)? = nil) {
  c.send(content: text.data(using: .utf8), completion: .contentProcessed { error in
    if error != nil { drop(c) } else { then?() }
  })
}

func cors(_ origin: String?) -> String {
  guard let origin = origin else { return "" }
  return "Access-Control-Allow-Origin: \(origin)\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Methods: GET\r\nVary: Origin\r\n"
}

func handle(_ c: NWConnection) {
  c.stateUpdateHandler = { state in
    if case .failed = state { drop(c) }
    if case .cancelled = state { clients.removeAll { $0 === c } }
  }
  c.start(queue: queue)
  c.receive(minimumIncompleteLength: 1, maximumLength: 16_384) { data, _, _, _ in
    guard let data = data, let request = String(data: data, encoding: .utf8) else { return drop(c) }
    let lines = request.components(separatedBy: "\r\n")
    let parts = (lines.first ?? "").split(separator: " ")
    let method = parts.first.map(String.init) ?? ""
    let path = parts.count > 1 ? String(parts[1]) : ""
    let origin = lines.first { $0.lowercased().hasPrefix("origin:") }.map { String($0.dropFirst(7)).trimmingCharacters(in: .whitespaces) }

    guard allowed(origin) else {
      return send(c, "HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n") { c.cancel() }
    }
    if method == "OPTIONS" {
      return send(c, "HTTP/1.1 204 No Content\r\n\(cors(origin))Access-Control-Max-Age: 600\r\nContent-Length: 0\r\nConnection: close\r\n\r\n") { c.cancel() }
    }
    guard method == "GET", path.hasPrefix("/lid") else {
      return send(c, "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n") { c.cancel() }
    }
    let head = "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\n\(cors(origin))Connection: keep-alive\r\n\r\n"
    let first = device == nil ? "data: {\"error\":\"no-sensor\"}\n\n" : (last >= 0 ? "data: {\"angle\":\(last)}\n\n" : "")
    send(c, head + "retry: 1500\n\n" + first)
    clients.append(c)
  }
}

let params = NWParameters.tcp
params.requiredLocalEndpoint = .hostPort(host: .ipv4(.loopback), port: NWEndpoint.Port(rawValue: port)!)
params.allowLocalEndpointReuse = true
let listener = try! NWListener(using: params)
listener.newConnectionHandler = handle
listener.stateUpdateHandler = { state in
  switch state {
  case .ready:
    if device == nil { return }
    print("")
    print("  Clamshell can feel your lid now (\(last)°).")
    print("  Go back to the Clamshell page in Chrome and move your screen.")
    print("  If Chrome asks to look for devices on your network, click Allow.")
    print("  Leave this window open while you use it.")
    print("  Press Control-C to stop.")
    print("")
  case .failed:
    print("")
    print("  Clamshell's lid helper is already running in another Terminal window.")
    print("  You don't need a second one: go back to the Clamshell page and move your screen.")
    print("")
    exit(1)
  default: break
  }
}
listener.start(queue: queue)

// Read the hinge about 60 times a second and pass on every change.
let timer = DispatchSource.makeTimerSource(queue: queue)
timer.schedule(deadline: .now(), repeating: .milliseconds(16))
timer.setEventHandler {
  guard let angle = readAngle(), angle != last else { return }
  last = angle
  for c in clients { send(c, "data: {\"angle\":\(angle)}\n\n") }
}
timer.resume()

// A comment every 15 seconds keeps idle connections open.
let keepAlive = DispatchSource.makeTimerSource(queue: queue)
keepAlive.schedule(deadline: .now() + 15, repeating: 15)
keepAlive.setEventHandler { for c in clients { send(c, ": still here\n\n") } }
keepAlive.resume()

dispatchMain()
