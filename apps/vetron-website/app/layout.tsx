import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Vetron POS — Food-Chain & Restaurant Software You Actually Own",
  description:
    "Offline-first POS, kitchen display (KDS), tables, inventory, CRM, and Swiggy & Zomato integrations built for food chains and modern restaurants.",
  icons: {
    icon: [{ url: "/icons/favicon-32.png?v=2", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/icons/icon-192.png?v=2", sizes: "192x192", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
