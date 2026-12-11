import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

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
    <html lang="id" className={jakarta.className}>
      <body className="min-h-screen bg-[#F7F9FC] text-[#1F1F1F] antialiased">
        {children}
      </body>
    </html>
  );
}
