import type { Metadata } from "next";
import { Barlow, Teko } from "next/font/google";
import "./globals.css";

const heading = Teko({
  variable: "--font-heading",
  subsets: ["latin"],
});

const body = Barlow({
  variable: "--font-body",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BenchPress Live Scoring",
  description: "Lokální live scoring turnaje v benchpressu.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="cs" className={`${heading.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
