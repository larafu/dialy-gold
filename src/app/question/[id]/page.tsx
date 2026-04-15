import { getQuestionById } from "@/lib/db/queries";
import { MOCK_REPORT } from "@/lib/mock-data";
import { SectionKey } from "@/lib/types";
import SignalBadge from "@/components/cards/SignalBadge";
import SourceLabel from "@/components/cards/SourceLabel";
import Link from "next/link";

const SECTION_BG: Record<SectionKey, string> = {
  discovery: "bg-sect-discovery",
  tech: "bg-sect-tech",
  competitive: "bg-sect-competitive",
  trends: "bg-sect-trends",
  action: "bg-sect-action",
};

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const dbQuestion = await getQuestionById(id);
  const question =
    dbQuestion || MOCK_REPORT.questions.find((q) => q.id === id);
  const reportDate = dbQuestion?.reportDate || MOCK_REPORT.reportDate;

  if (!question) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center">
        <h1 className="title-cn text-xl mb-4">问题未找到</h1>
        <Link
          href="/"
          className="text-gold text-sm hover:underline underline-offset-4"
        >
          返回首页
        </Link>
      </div>
    );
  }

  const sectionBg =
    SECTION_BG[question.sectionKey as SectionKey] || "bg-gold";

  return (
    <div className="max-w-2xl mx-auto px-6">
      {/* 面包屑 */}
      <nav className="pt-8 text-[13px] animate-enter">
        <Link
          href="/today"
          className="text-ink-faint hover:text-gold transition-colors"
        >
          今日报告
        </Link>
        <span className="text-ink-faint mx-1.5">/</span>
        <span className="text-ink-tertiary">
          {question.questionKey.toUpperCase()}
        </span>
      </nav>

      {/* 文章头 */}
      <header className="pt-6 pb-8 animate-enter delay-1">
        <div className="flex items-center gap-2.5 mb-4">
          <span
            className={`${sectionBg} text-white label-sm px-2 py-0.5 rounded`}
          >
            {question.questionKey}
          </span>
          <span className="text-[12px] text-ink-faint">{reportDate}</span>
          <SignalBadge score={question.signalScore} />
        </div>

        <h1 className="title-cn text-[1.5rem] sm:text-[1.75rem] leading-[1.4] mb-5">
          {question.questionTitle}
        </h1>

        <div className="flex flex-wrap gap-1.5">
          {question.sourceLabels.map((label) => (
            <SourceLabel key={label} label={label} />
          ))}
        </div>
      </header>

      <hr className="divider-gold mb-8" />

      {/* 正文 */}
      <article className="prose-report animate-enter delay-2">
        {renderMarkdown(question.answerMd)}
      </article>

      {/* Takeaway */}
      <aside className="my-10 border-l-[3px] border-gold bg-gold-bg rounded-r-lg pl-5 pr-6 py-5 animate-enter delay-3">
        <p className="label-sm text-gold mb-2">Takeaway</p>
        <p className="body-cn text-[14px] leading-[1.8] italic">
          {question.takeawayMd}
        </p>
      </aside>

      {/* 返回 */}
      <div className="animate-enter delay-4">
        <hr className="divider mb-6" />
        <Link
          href="/today"
          className="text-gold text-[13px] font-semibold hover:underline underline-offset-4 decoration-gold/40"
        >
          &larr; 返回今日报告
        </Link>
      </div>
    </div>
  );
}

/* ——— Markdown 渲染 ——— */

function renderMarkdown(md: string) {
  const lines = md.split("\n");
  const elements: React.ReactNode[] = [];

  lines.forEach((line, i) => {
    if (line.startsWith("### ")) {
      elements.push(
        <h3 key={i} className="font-ui text-[13px] font-bold uppercase tracking-[0.04em] text-ink-tertiary mt-6 mb-2">
          {line.slice(4)}
        </h3>
      );
    } else if (line.startsWith("## ")) {
      elements.push(
        <h2 key={i} className="title-cn text-lg mt-8 mb-3">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith("**") && line.endsWith("**")) {
      elements.push(
        <h3 key={i} className="font-ui text-[13px] font-bold uppercase tracking-[0.04em] text-ink-tertiary mt-6 mb-2">
          {line.replace(/\*\*/g, "")}
        </h3>
      );
    } else if (line.startsWith("- ")) {
      elements.push(
        <li key={i} className="ml-4 mb-1.5 leading-[1.8]">
          {renderInline(line.slice(2))}
        </li>
      );
    } else if (line.startsWith("> ")) {
      elements.push(
        <blockquote key={i} className="border-l-[3px] border-gold bg-gold-bg pl-4 pr-4 py-2 my-3 rounded-r text-ink-secondary italic">
          {renderInline(line.slice(2))}
        </blockquote>
      );
    } else if (line.startsWith("| ")) {
      elements.push(
        <p key={i} className="font-mono text-[13px] text-ink-tertiary leading-relaxed">
          {line}
        </p>
      );
    } else if (line.trim() === "") {
      elements.push(<div key={i} className="h-2" />);
    } else {
      elements.push(
        <p key={i} className="mb-2.5 leading-[1.85]">
          {renderInline(line)}
        </p>
      );
    }
  });

  return elements;
}

function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="text-ink font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={i} className="italic text-ink-tertiary">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}
