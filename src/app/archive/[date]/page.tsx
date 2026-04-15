import { getReportByDate } from "@/lib/db/queries";
import { MOCK_REPORT } from "@/lib/mock-data";
import { SECTIONS, SectionKey } from "@/lib/types";
import QuestionCard from "@/components/cards/QuestionCard";
import Link from "next/link";

const SECTION_NUM: Record<SectionKey, string> = {
  discovery: "01",
  tech: "02",
  competitive: "03",
  trends: "04",
  action: "05",
};

const SECTION_DOT: Record<SectionKey, string> = {
  discovery: "bg-sect-discovery",
  tech: "bg-sect-tech",
  competitive: "bg-sect-competitive",
  trends: "bg-sect-trends",
  action: "bg-sect-action",
};

export default async function ArchiveDatePage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  const report = (await getReportByDate(date)) || MOCK_REPORT;

  const sections = (Object.keys(SECTIONS) as SectionKey[]).map((key) => ({
    key,
    ...SECTIONS[key],
    questions: report.questions
      .filter((q) => q.sectionKey === key)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  }));

  return (
    <div className="max-w-2xl mx-auto px-6">
      {/* 面包屑 */}
      <nav className="pt-8 text-[13px] animate-enter">
        <Link
          href="/archive"
          className="text-ink-faint hover:text-gold transition-colors"
        >
          归档
        </Link>
        <span className="text-ink-faint mx-1.5">/</span>
        <span className="text-ink-tertiary">{date}</span>
      </nav>

      {/* 报告头 */}
      <section className="pt-6 pb-8 animate-enter delay-1">
        <span className="label-sm text-ink-faint block mb-4">
          {report.reportDate}
        </span>
        <h1 className="title-cn text-2xl sm:text-3xl mb-3">
          {report.title}
        </h1>
        <p className="text-ink-tertiary text-[13px] leading-relaxed max-w-lg">
          {report.summary}
        </p>
      </section>

      <hr className="divider" />

      {/* 板块 */}
      <div className="mt-8 space-y-10">
        {sections
          .filter((s) => s.questions.length > 0)
          .map((section, idx) => (
            <section
              key={section.key}
              className={`animate-enter delay-${Math.min(idx + 1, 6)}`}
            >
              <div className="flex items-center gap-3 mb-6">
                <span
                  className={`${SECTION_DOT[section.key]} text-white label-sm w-6 h-6 flex items-center justify-center rounded`}
                >
                  {SECTION_NUM[section.key]}
                </span>
                <h2 className="font-ui text-[15px] font-bold text-ink">
                  {section.label}
                </h2>
                <span className="text-ink-faint text-[12px]">
                  {section.labelEn}
                </span>
              </div>

              <div className="space-y-7">
                {section.questions.map((q) => (
                  <QuestionCard
                    key={q.id}
                    question={q}
                    reportDate={report.reportDate}
                  />
                ))}
              </div>

              <hr className="divider mt-8" />
            </section>
          ))}
      </div>
    </div>
  );
}
