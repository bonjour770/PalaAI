import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "pala. — Un espace pour avancer",
  description: "Un espace simple pour réfléchir, apprendre, écrire et créer.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="fr"><body>{children}</body></html>;
}