import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vuốt Tóc Wild",
  description: "Chơi cùng bạn bè, tiễn Wild về Úc.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="antialiased">{children}</body>
    </html>
  );
}
