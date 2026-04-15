import Link from "next/link";
import { HomepageCardData } from "@/lib/types";
import { QUESTION_META } from "@/lib/types";

export default function HeroCard({ card }: { card: HomepageCardData }) {
  const meta = QUESTION_META[card.questionKey];

  return (
    <Link href={card.href} className="block group">
      <article className="bg-bg-elevated rounded-lg border border-border-subtle p-6 sm:p-8 card-lift">
        <span className="label-sm text-gold mb-3 block">
          {meta?.cardLabel || "今日焦点"}
        </span>

        <h2 className="title-cn text-xl sm:text-2xl mb-3 group-hover:text-gold transition-colors">
          {card.title}
        </h2>

        <p className="body-cn text-[14px] leading-[1.8] line-clamp-4 mb-5">
          {card.blurb}
        </p>

        <span className="text-gold text-[13px] font-semibold group-hover:underline underline-offset-4 decoration-gold/40">
          阅读完整分析 &rarr;
        </span>
      </article>
    </Link>
  );
}
