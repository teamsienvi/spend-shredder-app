import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpendShredder | Shred Wasted Amazon Ad Spend in Minutes",
  description: "Upload your Amazon Bulk Operations file and get an AI-generated Action Pack to cut wasted ad spend, optimize bids, and scale profitable keywords — ready to upload back to Seller Central.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
