import type { Metadata } from "next";
import { AsciiLanding } from "@/components/ascii/ascii-landing";

export const metadata: Metadata = {
  title: "boa — ascii (test)",
  description: "A test landing for boa in an ASCII terminal theme.",
};

export default function AsciiPage() {
  return <AsciiLanding />;
}
