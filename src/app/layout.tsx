import type { Metadata, Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import "./globals.css";
import "./laptop.css";

const mona = Mona_Sans({ variable: "--font-mona", subsets: ["latin"], weight: "variable" });


export const metadata: Metadata = {
  title: "Clamshell · answer with your lid",
  description: "Ask anything. The model builds an interface, and you answer it by moving your MacBook's lid.",
};

export const viewport: Viewport = { themeColor: "#0d1117" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mona.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
