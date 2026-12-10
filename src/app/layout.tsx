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
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..48,400..600,0..1,0&display=block"
        />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
