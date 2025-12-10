import type {Metadata} from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "254 Thrift Avenue",
  description: "Inventory and warehouse management system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

