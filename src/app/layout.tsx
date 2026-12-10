import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });


export const metadata: Metadata = {
  title: "Clamshell · answer with your lid",
  description: "Ask anything. The model builds an interface, and you answer it by moving your MacBook's lid.",
};

export const viewport: Viewport = { themeColor: "#f5f5f7" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
