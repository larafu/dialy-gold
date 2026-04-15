import Link from "next/link";
import { getLatestReport } from "@/lib/db/queries";
import HeroCard from "@/components/cards/HeroCard";
import SecondaryCard from "@/components/cards/SecondaryCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const report = await getLatestReport();
  const heroCard = report.homepageCards.find((c) => c.cardType === "hero");
  const secondaryCards = report.homepageCards.filter(
    (c) => c.cardType === "secondary"
  );

  return (
    <div className="max-w-2xl mx-auto px-6">
      {/* ---- 头部 ---- */}
      <section className="pt-12 pb-10 animate-enter">
        <div className="flex items-center gap-2 mb-5">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-sig-strong animate-pulse" />
          <span className="label-sm text-ink-faint">
            {report.reportDate} &middot; {report.questions.length} signals
          </span>
        </div>

        <h1 className="title-cn text-[2rem] sm:text-[2.5rem] leading-[1.3] mb-4">
          Builder 的
          <br className="sm:hidden" />
          每日情报
        </h1>

        <p className="body-cn text-[15px] max-w-md mb-7">
          每天从 HN、GitHub、Product Hunt 等 11 个源头提炼信号，
          帮你在 2 小时内找到最值得做的事。
        </p>

        <div className="flex gap-3">
          <Link
            href="/today"
            className="inline-flex items-center h-9 px-5 bg-gold text-white text-[13px] font-semibold rounded-md hover:bg-gold-hover transition-colors"
          >
            今日完整报告
          </Link>
          <Link
            href="/archive"
            className="inline-flex items-center h-9 px-5 border border-border text-ink-tertiary text-[13px] font-medium rounded-md hover:border-gold hover:text-gold transition-colors"
          >
            历史归档
          </Link>
        </div>
      </section>

      {/* ---- Hero ---- */}
      {heroCard && (
        <section className="animate-enter delay-1">
          <hr className="divider mb-8" />
          <p className="label-sm text-gold mb-4">Lead Story</p>
          <HeroCard card={heroCard} />
        </section>
      )}

      {/* ---- Briefing ---- */}
      <section className="mt-10 animate-enter delay-2">
        <hr className="divider mb-8" />
        <p className="label-sm text-ink-faint mb-5">Briefing</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {secondaryCards.map((card, i) => (
            <div key={card.id} className={`animate-enter delay-${i + 3}`}>
              <SecondaryCard card={card} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
