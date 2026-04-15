import Link from "next/link";
import { getLatestReport } from "@/lib/db/queries";
import { rankQuestions } from "@/lib/ranking/score";
import type { DimensionScore } from "@/lib/ranking/score";
import SignalBadge from "@/components/cards/SignalBadge";
import RankingCard from "@/components/cards/RankingCard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "排行榜 — Daily Gold",
  description: "今天翻到的石头，哪块最值钱？",
};

const SECT_DOT: Record<string, string> = {
  discovery: "bg-sect-discovery",
  tech: "bg-sect-tech",
  competitive: "bg-sect-competitive",
  trends: "bg-sect-trends",
  action: "bg-sect-action",
};

function DimensionBar({ d }: { d: DimensionScore }) {
  const pct = (d.score / 20) * 100;
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-3">
        <span className="text-[12px] text-ink-tertiary w-32 shrink-0 font-ui">
          {d.label}
        </span>
        <div className="flex-1 h-[6px] rounded-full bg-border overflow-hidden">
          <div
            className="h-full rounded-full bg-gold transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-[12px] font-ui font-bold text-ink-secondary w-12 text-right tabular-nums">
          {d.score}/20
        </span>
      </div>
      <p className="text-[11px] text-ink-faint pl-[8.5rem]">
        {d.comment}
      </p>
    </div>
  );
}

export default async function RankingPage() {
  const report = await getLatestReport();
  const ranked = rankQuestions(report.questions);

  const champion = ranked[0];
  const rest = ranked.slice(1);

  return (
    <div className="max-w-2xl mx-auto px-6 pb-20">
      {/* ---- Header ---- */}
      <section className="pt-12 pb-8 animate-enter">
        <span className="label-sm text-ink-faint block mb-4">
          {report.reportDate} · 排行榜
        </span>
        <h1 className="title-cn text-2xl sm:text-3xl mb-3">
          今天翻到的石头，哪块最值钱？
        </h1>
        <p className="text-ink-tertiary text-[13px] leading-relaxed max-w-lg">
          说白了，我帮你按五个维度打了分。每个维度都有出处：问题是不是真的（需求倒做填空题）、有没有蓝海（找哈尔滨程序员）、能不能2小时动手（数量游戏心态）、市场够不够大（TAM快速估算）、你自己会不会掏钱（Skin in the Game）。排在前面的，就是今天最值得你花时间的机会。
        </p>
      </section>

      <hr className="divider" />

      {/* ---- Champion Card ---- */}
      {champion && (
        <section className="mt-8 animate-enter delay-1">
          <div className="rounded-xl border-2 border-gold bg-bg-elevated p-6 relative overflow-hidden">
            {/* Gold glow */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gold" />

            <div className="flex items-center gap-2 mb-4">
              <span className="label-sm text-gold">今日金石头</span>
              <span className="label-sm text-ink-faint">#{champion.rank}</span>
            </div>

            {/* Title row */}
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full ${SECT_DOT[champion.question.sectionKey]}`} />
              <span className="label-sm text-ink-faint">{champion.question.questionKey}</span>
              <SignalBadge score={champion.question.signalScore} />
            </div>

            <h2 className="title-cn text-xl mb-4">
              {champion.question.questionTitle}
            </h2>

            {/* Composite score */}
            <div className="flex items-baseline gap-2 mb-5">
              <span className="font-ui font-bold text-3xl text-gold">
                {champion.score.composite}
              </span>
              <span className="text-[13px] text-ink-tertiary">/100</span>
              <span className="text-[13px] text-gold ml-1">
                {champion.score.tierComment}
              </span>
            </div>

            {/* 5 Dimension bars */}
            <div className="space-y-2.5 mb-5">
              {champion.score.dimensions.map((d) => (
                <DimensionBar key={d.key} d={d} />
              ))}
            </div>

            {/* Takeaway */}
            <div className="bg-gold-bg rounded-lg px-4 py-3 mb-4">
              <p className="text-[13px] text-ink-secondary italic leading-relaxed">
                {champion.question.takeawayMd}
              </p>
            </div>

            {/* CTA */}
            <Link
              href={`/question/${champion.question.id}`}
              className="text-[13px] font-medium text-gold hover:text-gold-hover transition-colors"
            >
              看完整分析，用六个追问验一验 &rarr;
            </Link>
          </div>
        </section>
      )}

      {/* ---- Rest of the list ---- */}
      <section className="mt-8 animate-enter delay-2">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-ui text-[13px] font-bold text-ink-tertiary uppercase tracking-wider">
            完整排名
          </h2>
          <span className="text-[11px] text-ink-faint font-ui">
            共 {ranked.length} 个机会
          </span>
        </div>

        <div className="space-y-1">
          {rest.map((item, idx) => (
            <div
              key={item.question.id}
              className={`animate-enter delay-${Math.min(idx + 3, 6)}`}
            >
              <RankingCard item={item} />
            </div>
          ))}
        </div>
      </section>

      {/* ---- Footer wisdom ---- */}
      <section className="mt-12 animate-enter delay-6">
        <hr className="divider-gold mb-6" />
        <p className="text-[13px] text-ink-tertiary leading-relaxed mb-3">
          翻石头是概率游戏 — Pieter Levels 成功率5%，用数量踏平概率。排在第一不代表一定能赚钱，排在最后也可能藏着金子。关键不是排名，是你愿不愿意花2小时去验证。花2小时验比想2天靠谱。
        </p>
        <p className="text-[13px] text-ink-faint leading-relaxed mb-3">
          看到感兴趣的？先做需求倒做填空题："什么人，在什么场景下，愿意花多少钱，解决什么问题？"填不出来的，先别动手。
        </p>
        <p className="text-[13px] text-ink-faint leading-relaxed">
          填得出来的，用 <code className="text-[12px] bg-bg-sunken px-1.5 py-0.5 rounded text-ink-tertiary">/office-hours</code> 再验一验 — 六个追问帮你想清楚它是不是真需求。第一个回答通常是包装过的，真正的答案在第二次、第三次追问之后才出来。
        </p>
      </section>
    </div>
  );
}
