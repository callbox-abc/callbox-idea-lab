import { Inter } from "next/font/google";
import { INTRO_HEAD_SCRIPT } from "../lib/introScript";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata = {
  title: "Callbox Idea Lab",
  description: "AI-powered content suite for Callbox Inc.",
};

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning: the head script may add a class to <html> before React hydrates.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INTRO_HEAD_SCRIPT }} />
      </head>
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
