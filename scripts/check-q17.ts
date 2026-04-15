import { PrismaClient } from "@prisma/client";

async function main() {
  const db = new PrismaClient();

  // Get latest report
  const report = await db.report.findFirst({
    where: { reportDate: "2026-04-15" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (!report) { console.log("No report"); return; }

  for (const qKey of ["q4", "q17", "q10"]) {
    const q = await db.reportQuestion.findFirst({
      where: { reportId: report.id, questionKey: qKey },
    });
    if (q) {
      console.log(`\n${"=".repeat(60)}`);
      console.log(`## ${qKey}: ${q.questionTitle}`);
      console.log(`Signal: ${q.signalLabel} | Sources: ${q.sourceLabels}`);
      console.log(`${"=".repeat(60)}`);
      console.log(q.answerMd.slice(0, 2000));
      console.log(`\n--- Takeaway ---\n${q.takeawayMd}`);
    }
  }

  await db.$disconnect();
}

main().catch(console.error);
