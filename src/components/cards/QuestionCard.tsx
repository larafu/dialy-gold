import Link from "next/link";
import { QuestionData, SectionKey } from "@/lib/types";
import SignalBadge from "./SignalBadge";
import SourceLabel from "./SourceLabel";

export default function QuestionCard({
  question,
}: {
  question: QuestionData;
  reportDate: string;
}) {
  const sectionKey = question.sectionKey as SectionKey;

  return (
    <article className={`accent-bar accent-bar-${sectionKey} pl-5 py-0.5`}>
      {/* 元信息行 */}
      <div className="flex items-center gap-2.5 mb-2">
        <span className="label-sm text-ink-faint">
          {question.questionKey}
        </span>
        <SignalBadge score={question.signalScore} />
        <div className="flex gap-1 flex-wrap">
          {question.sourceLabels.map((s) => (
            <SourceLabel key={s} label={s} />
          ))}
        </div>
      </div>

      {/* 标题 */}
      <h3 className="title-cn text-[17px] leading-[1.55] mb-2">
        <Link
          href={`/question/${question.id}`}
          className="hover:text-gold transition-colors"
        >
          {question.questionTitle}
        </Link>
      </h3>

      {/* 摘要 */}
      <p className="body-cn text-[13.5px] leading-[1.8] line-clamp-3 mb-3">
        {question.answerMd.replace(/[*#|`\-\[\]>]/g, "").slice(0, 240)}...
      </p>

      {/* Takeaway */}
      <div className="border-l-2 border-gold pl-3 py-1 mb-3 bg-gold-bg/50 rounded-r">
        <p className="text-[13px] text-ink-secondary leading-[1.7] italic line-clamp-2">
          {question.takeawayMd}
        </p>
      </div>

      <Link
        href={`/question/${question.id}`}
        className="text-gold text-[13px] font-semibold hover:underline underline-offset-4 decoration-gold/40"
      >
        完整分析 &rarr;
      </Link>
    </article>
  );
}
