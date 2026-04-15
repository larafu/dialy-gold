import Link from "next/link";
import { getReportsIndex } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export default async function ArchivePage() {
  const reports = await getReportsIndex();

  return (
    <div className="max-w-2xl mx-auto px-6">
      <section className="pt-12 pb-8 animate-enter">
        <h1 className="title-cn text-2xl mb-2">历史归档</h1>
        <p className="text-ink-tertiary text-[13px]">
          每一期 Daily Gold，按日期倒序排列。
        </p>
      </section>

      <hr className="divider" />

      <div className="mt-6 divide-y divide-border-subtle">
        {reports.map((report, i) => (
          <Link
            key={report.reportDate}
            href={`/archive/${report.reportDate}`}
            className={`flex gap-5 py-5 group animate-enter delay-${Math.min(i + 1, 6)}`}
          >
            {/* 日期 */}
            <span className="shrink-0 w-[5.5rem] font-mono text-[13px] text-gold font-medium tabular-nums pt-0.5">
              {report.reportDate}
            </span>

            {/* 内容 */}
            <div className="flex-1 min-w-0">
              <h2 className="title-cn text-base group-hover:text-gold transition-colors mb-0.5">
                {report.title}
              </h2>
              <p className="text-ink-tertiary text-[13px] leading-relaxed line-clamp-2">
                {report.summary}
              </p>
              <span className="label-sm text-ink-faint mt-1.5 inline-block">
                {report.questionCount} signals
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
