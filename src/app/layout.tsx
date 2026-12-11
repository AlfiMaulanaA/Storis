import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Storis — Personal NAS",
  description: "Penyimpanan NAS pribadi di jaringan lokal",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F7F9FC] text-[#1F1F1F] antialiased">
        {children}
      </body>
    </html>
  );
}
