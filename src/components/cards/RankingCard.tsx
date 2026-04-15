import Link from "next/link";
import SignalBadge from "./SignalBadge";
import type { RankedQuestion, DimensionScore } from "@/lib/ranking/score";

const SECT_DOT: Record<string, string> = {
  discovery: "bg-sect-discovery",
  tech: "bg-sect-tech",
  competitive: "bg-sect-competitive",
  trends: "bg-sect-trends",
  action: "bg-sect-action",
};

function MiniBar({ d }: { d: DimensionScore }) {
  const pct = (d.score / 20) * 100;
  return (
    <div className="flex items-center gap-1.5" title={`${d.label}: ${d.score}/20`}>
      <div className="w-10 h-[3px] rounded-full bg-border overflow-hidden">
        <div
          className="h-full rounded-full bg-gold"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function RankingCard({ item }: { item: RankedQuestion }) {
  const { question: q, rank, score } = item;
  const isTop3 = rank <= 3;

  const scoreColor =
    score.composite >= 70
      ? "text-gold"
      : score.composite >= 50
        ? "text-ink"
        : "text-ink-tertiary";

  return (
    <Link
      href={`/question/${q.id}`}
      className={`block rounded-lg px-4 py-3 transition-colors group ${
        isTop3
          ? "bg-bg-elevated border border-border-subtle"
          : "hover:bg-bg-elevated/50"
      }`}
    >
      {/* Row 1: rank + meta + score */}
      <div className="flex items-center gap-3">
        {/* Rank */}
        <span
          className={`font-ui font-bold text-[15px] w-6 text-right shrink-0 ${
            isTop3 ? "text-gold" : "text-ink-faint"
          }`}
        >
          {rank}
        </span>

        {/* Section dot + qKey + Signal */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`w-2 h-2 rounded-full ${SECT_DOT[q.sectionKey]}`} />
          <span className="label-sm text-ink-faint">{q.questionKey}</span>
          <SignalBadge score={q.signalScore} />
        </div>

        {/* Title — desktop inline, mobile wraps to row 2 */}
        <span className="hidden sm:inline text-[13.5px] text-ink-secondary group-hover:text-gold transition-colors truncate flex-1 min-w-0">
          {q.questionTitle}
        </span>

        {/* Mini bars — desktop only */}
        <div className="hidden sm:flex items-center gap-1 shrink-0">
          {score.dimensions.map((d) => (
            <MiniBar key={d.key} d={d} />
          ))}
        </div>

        {/* Total + tier */}
        <div className="flex items-baseline gap-1.5 shrink-0 ml-auto sm:ml-0">
          <span className={`font-ui font-bold text-[14px] tabular-nums ${scoreColor}`}>
            {score.composite}
          </span>
          <span className="hidden sm:inline text-[11px] text-ink-faint">
            {score.tierComment}
          </span>
        </div>
      </div>

      {/* Row 2: title on mobile */}
      <p className="sm:hidden text-[13.5px] text-ink-secondary group-hover:text-gold transition-colors mt-1.5 pl-9 line-clamp-2">
        {q.questionTitle}
      </p>

      {/* Tier comment on mobile */}
      <span className="sm:hidden text-[11px] text-ink-faint pl-9 block mt-0.5">
        {score.tierComment}
      </span>
    </Link>
  );
}
