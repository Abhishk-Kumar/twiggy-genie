import "./globals.css";
import { Metadata } from "next";
import { Newsreader, Geist, Geist_Mono } from "next/font/google";

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
  axes: ["opsz"],
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Twiggy Genie",
  description:
    "Precision food ordering agent — allergies, diet and budget enforced in code. Chat, MCP or both.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${newsreader.variable} ${geist.variable} ${geistMono.variable} font-sans antialiased min-h-[100dvh]`}
      >
        {children}
      </body>
    </html>
  );
}
