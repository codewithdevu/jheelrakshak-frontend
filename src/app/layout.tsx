import type { Metadata } from "next";
import { AuthProvider } from "@/components/AuthProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "JheelRakshak | Report. Track. Protect.",
  description:
    "Smart Lake Protection & Civic Grievance Management Platform for Udaipur's lakes and public spaces.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F4F5EF] text-[#123D32] antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
