import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Motylek Market — Twoja apka zakupowa",
  description:
    "Kupony, gazetka promocyjna, punkty oraz szybkie zamówienia z odbiorem w sklepie lub dostawą pod adres w Motylek Market.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#E32629",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pl">
      <body className="antialiased selection:bg-[#F7C631]/40">{children}</body>
    </html>
  );
}
