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
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[#F7F9FC] dark:bg-[#0B1120] text-[#1F1F1F] dark:text-[#F1F5F9] antialiased">
        {children}
      </body>
    </html>
  );
}
