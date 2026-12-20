import type { Metadata } from "next";
import { SessionProvider } from "@/app/components/session-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rotor Console — Monitor & Control",
  description: "Dashboard monitoring dan kontrol motor serta kipas.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body><SessionProvider>{children}</SessionProvider></body>
    </html>
  );
}
