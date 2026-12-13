import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mantik’s Live Tracker — WoW Forever",
  description: "Live auction house analytics, market trends and farming insights for WoW Forever EU."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
