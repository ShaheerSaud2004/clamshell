// Prints the MacBook lid angle in degrees, one line per change, about 60 times a second.
// The hinge sensor is an Apple SPU HID device (vendor 0x05AC, product 0x8104,
// usage page 0x20 "sensor", usage 0x8A "orientation"); feature report 1 carries the angle.
import Foundation
import IOKit.hid

setvbuf(stdout, nil, _IOLBF, 0)

let manager = IOHIDManagerCreate(kCFAllocatorDefault, IOOptionBits(kIOHIDOptionsTypeNone))
IOHIDManagerSetDeviceMatching(manager, [
  kIOHIDVendorIDKey: 0x05AC, kIOHIDProductIDKey: 0x8104,
  kIOHIDPrimaryUsagePageKey: 0x0020, kIOHIDPrimaryUsageKey: 0x008A,
] as CFDictionary)
IOHIDManagerOpen(manager, IOOptionBits(kIOHIDOptionsTypeNone))

guard let devices = IOHIDManagerCopyDevices(manager) as? Set<IOHIDDevice>, let device = devices.first else {
  print("error no-sensor")
  exit(2)
}

var last = -1
while true {
  var report = [UInt8](repeating: 0, count: 8)
  var length = CFIndex(report.count)
  if IOHIDDeviceGetReport(device, kIOHIDReportTypeFeature, 1, &report, &length) == kIOReturnSuccess, length >= 3 {
    let angle = Int(UInt16(report[1]) | (UInt16(report[2]) << 8))
    if angle != last {
      print(angle)
      last = angle
    }
  }
  usleep(16_000)
}
