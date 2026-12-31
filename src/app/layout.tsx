import "./globals.css";
import { Metadata } from "next";
import { Newsreader, Geist, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";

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
  openGraph: {
    title: "Twiggy Genie — Precision Food Ordering Agent",
    description:
      "Order food with allergies, diet and budget enforced in code. Vegetarian-first, allergen-safe, budget-enforced.",
    type: "website",
    url: "https://twiggy-genie-beta-eight.vercel.app/",
    images: [
      {
        url: "/images/food-hero.jpg",
        width: 1600,
        height: 1200,
        alt: "Twiggy Genie — vegetarian food ordering",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Twiggy Genie",
    description:
      "Order food with allergies, diet and budget enforced in code.",
    images: ["/images/food-hero.jpg"],
  },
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
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
