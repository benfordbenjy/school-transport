import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "School Transport",
  description: "Operator dashboard for Kenyan school transport providers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
