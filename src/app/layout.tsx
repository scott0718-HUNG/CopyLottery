import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "台灣 EduAI 教師方舟：我們一起乘風破浪｜社團抽獎系統",
  description: "匯入參與名單、設定排除人員與獎項，進入姓名拉霸抽獎舞台。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
