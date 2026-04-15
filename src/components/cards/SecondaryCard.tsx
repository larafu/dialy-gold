import Link from "next/link";
import { HomepageCardData } from "@/lib/types";
import { QUESTION_META } from "@/lib/types";

export default function SecondaryCard({ card }: { card: HomepageCardData }) {
  const meta = QUESTION_META[card.questionKey];

  return (
    <Link href={card.href} className="block group">
      <article className="h-full">
        <span className="label-sm text-ink-faint mb-2 block">
          {meta?.cardLabel || card.questionKey.toUpperCase()}
        </span>

        <h3 className="title-cn text-base leading-[1.5] mb-2 group-hover:text-gold transition-colors">
          {card.title}
        </h3>

        <p className="text-ink-tertiary text-[13px] leading-[1.75] line-clamp-3">
          {card.blurb}
        </p>
      </article>
    </Link>
  );
}
