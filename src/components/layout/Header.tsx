import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-50 bg-bg/90 backdrop-blur-md border-b border-border">
      <div className="max-w-2xl mx-auto px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-baseline gap-1 group">
          <span className="font-ui text-lg font-bold text-ink tracking-tight">
            Daily
          </span>
          <span className="font-cn text-lg font-bold text-gold tracking-tight">
            Gold
          </span>
        </Link>

        {/* Nav */}
        <nav className="flex items-center gap-5">
          <NavLink href="/today">今日</NavLink>
          <NavLink href="/ranking">排行榜</NavLink>
          <NavLink href="/archive">归档</NavLink>
        </nav>
      </div>
    </header>
  );
}

function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="text-[13px] font-medium text-ink-tertiary hover:text-gold transition-colors"
    >
      {children}
    </Link>
  );
}
