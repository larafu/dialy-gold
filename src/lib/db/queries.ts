import { prisma } from "./prisma";
import { ReportData, QuestionData, HomepageCardData, SignalScore } from "@/lib/types";
import { MOCK_REPORT, MOCK_REPORTS_INDEX } from "@/lib/mock-data";

/**
 * Get the latest report (today or most recent).
 * Falls back to mock data if DB is empty.
 */
export async function getLatestReport(): Promise<ReportData> {
  try {
    const report = await prisma.report.findFirst({
      where: { status: "published" },
      orderBy: { reportDate: "desc" },
      include: {
        questions: { orderBy: { sortOrder: "asc" } },
        homepageCards: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!report) return MOCK_REPORT;

    return mapReport(report);
  } catch {
    return MOCK_REPORT;
  }
}

/**
 * Get a report by date
 */
export async function getReportByDate(
  date: string
): Promise<ReportData | null> {
  try {
    const report = await prisma.report.findUnique({
      where: { reportDate: date },
      include: {
        questions: { orderBy: { sortOrder: "asc" } },
        homepageCards: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!report || report.status !== "published") return null;
    return mapReport(report);
  } catch {
    return null;
  }
}

/**
 * Get a question by ID
 */
export async function getQuestionById(
  id: string
): Promise<(QuestionData & { reportDate: string }) | null> {
  try {
    // First try by cuid
    let q = await prisma.reportQuestion.findFirst({
      where: { id },
      include: { report: true },
    });

    // If not found, try parsing as {questionKey}-{reportDate} (e.g. "q17-20260413")
    if (!q) {
      const match = id.match(/^(q\d+)-(\d{4}-?\d{2}-?\d{2})$/);
      if (match) {
        const questionKey = match[1];
        const rawDate = match[2];
        const reportDate = rawDate.includes("-")
          ? rawDate
          : `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`;
        q = await prisma.reportQuestion.findFirst({
          where: { questionKey, report: { reportDate, status: "published" } },
          include: { report: true },
        });
      }
    }

    if (!q || q.report.status !== "published") return null;

    return {
      ...mapQuestion(q),
      reportDate: q.report.reportDate,
    };
  } catch {
    return null;
  }
}

/**
 * Get all reports for archive listing
 */
export async function getReportsIndex(): Promise<
  { reportDate: string; title: string; questionCount: number; summary: string }[]
> {
  try {
    const reports = await prisma.report.findMany({
      where: { status: "published" },
      orderBy: { reportDate: "desc" },
      include: { _count: { select: { questions: true } } },
    });

    if (reports.length === 0) return MOCK_REPORTS_INDEX;

    return reports.map((r) => ({
      reportDate: r.reportDate,
      title: r.title,
      questionCount: r._count.questions,
      summary: r.summary,
    }));
  } catch {
    return MOCK_REPORTS_INDEX;
  }
}

// ---- Mappers ----

function mapReport(report: {
  id: string;
  reportDate: string;
  title: string;
  summary: string;
  createdAt: Date;
  questions: Array<{
    id: string;
    questionKey: string;
    sectionKey: string;
    questionTitle: string;
    signalScore: number;
    signalLabel: string;
    sourceLabels: string;
    answerMd: string;
    takeawayMd: string;
    sortOrder: number;
  }>;
  homepageCards: Array<{
    id: string;
    cardType: string;
    questionKey: string;
    title: string;
    blurb: string;
    href: string;
    sortOrder: number;
  }>;
}): ReportData {
  return {
    id: report.id,
    reportDate: report.reportDate,
    title: report.title,
    summary: report.summary,
    createdAt: report.createdAt.toISOString(),
    questions: report.questions.map(mapQuestion),
    homepageCards: report.homepageCards.map((c) => ({
      id: c.id,
      cardType: c.cardType as "hero" | "secondary",
      questionKey: c.questionKey,
      title: c.title,
      blurb: c.blurb,
      href: c.href,
      sortOrder: c.sortOrder,
    })),
  };
}

function mapQuestion(q: {
  id: string;
  questionKey: string;
  sectionKey: string;
  questionTitle: string;
  signalScore: number;
  signalLabel: string;
  sourceLabels: string;
  answerMd: string;
  takeawayMd: string;
  sortOrder: number;
}): QuestionData {
  let sourceLabels: string[];
  try {
    sourceLabels = JSON.parse(q.sourceLabels);
  } catch {
    sourceLabels = [];
  }

  return {
    id: q.id,
    questionKey: q.questionKey,
    sectionKey: q.sectionKey as QuestionData["sectionKey"],
    questionTitle: q.questionTitle,
    signalScore: q.signalScore as SignalScore,
    signalLabel: q.signalLabel,
    sourceLabels,
    answerMd: q.answerMd,
    takeawayMd: q.takeawayMd,
    sortOrder: q.sortOrder,
  };
}
