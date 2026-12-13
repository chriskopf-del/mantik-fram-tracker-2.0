import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mantik Farm Ticker — WoW Forever",
  description: "Farm rankings and auction house market insights for WoW Forever EU."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
