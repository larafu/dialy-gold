import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();

async function main() {
  const report = await db.report.findFirst({
    where: { reportDate: "2026-04-14" },
    include: { questions: { orderBy: { sortOrder: "asc" } } },
  });

  if (!report) {
    console.log("No report found");
    return;
  }

  console.log("=== 报告概况 ===");
  console.log("日期:", report.reportDate);
  console.log("标题:", report.title);
  console.log("摘要:", report.summary);
  console.log("状态:", report.status);
  console.log("问题数:", report.questions.length);
  console.log("");

  for (const q of report.questions) {
    const sources = JSON.parse(q.sourceLabels as string || "[]");
    const signal =
      q.signalScore === 0 ? "⚪无信号" : q.signalScore === 1 ? "🟢中" : "🟢🟢强";
    console.log("────────────────────────");
    console.log(
      `${q.questionKey.toUpperCase()} [${q.sectionKey}] ${signal}`
    );
    console.log("标题:", q.questionTitle);
    console.log("数据源:", sources.length > 0 ? sources.join(", ") : "(无真实数据)");
    console.log("--- 答案 ---");
    console.log(q.answerMd);
    console.log("--- Takeaway ---");
    console.log(q.takeawayMd);
    console.log("");
  }

  await db.$disconnect();
}
main().catch(console.error);
