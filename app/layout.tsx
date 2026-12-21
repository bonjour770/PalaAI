import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PalaAI — Votre assistant intelligent",
  description: "Discutez, créez et explorez avec PalaAI.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}