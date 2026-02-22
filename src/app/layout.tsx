import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Aurora – DEX Checker",
  description: "Smart money tracking and DEX token analysis tool",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-dark-900 text-gray-200 antialiased">
        <Header />
        <main className="max-w-[1400px] mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
