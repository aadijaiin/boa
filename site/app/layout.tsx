import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "boa — an autonomous finance team for any company",
  description: "Agents that learn your company, reconcile your records, explain every call and ask before they act.",
  other: { "color-scheme": "only light", "darkreader-lock": "" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full overflow-x-clip font-sans text-[#2c4560]">
        <noscript>
          <style>{`.reveal{opacity:1;transform:none}.splash{display:none}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
