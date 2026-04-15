import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/layout/Header";

export const metadata: Metadata = {
  title: "Daily Gold — Builder 的每日情报",
  description:
    "每天自动抓取 Hacker News、GitHub、Product Hunt 等平台，提炼最值得行动的机会与信号。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=IBM+Plex+Mono:wght@400;500&family=Noto+Serif+SC:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <Header />
        <main className="min-h-screen pb-16">{children}</main>

        <footer className="border-t border-border py-10">
          <div className="max-w-2xl mx-auto px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-ui text-sm font-semibold text-ink">
                Daily <span className="text-gold">Gold</span>
              </p>
              <p className="text-xs text-ink-faint mt-0.5">
                HN · GitHub · Product Hunt · Reddit · V2EX &mdash; 11
                sources, 20 questions, every&nbsp;day.
              </p>
            </div>
            <p className="text-[11px] text-ink-faint">
              Built for builders who ship.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
