import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Emit Solar — TNB Bill Parser",
  description:
    "Upload a TNB electricity bill (PDF or image) and export clean, structured JSON. Bills are not stored.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
