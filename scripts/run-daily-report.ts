/**
 * run-daily-report.ts
 *
 * 每日报告生成脚本 — 分阶段流水线版。
 *
 * 流程:
 *   05:30 抓原始数据（HN / GitHub / PH / Trends）
 *   05:40 抓详情页 / repo / 评论 / 官网补充信息
 *   05:50 标准化 + 去重 + 分类 + signal 预计算
 *   06:00 逐题跑 q01~q20（每题独立生成）
 *   06:12 质量检查 + fallback 处理
 *   06:18 写入数据库（status=draft）
 *   06:20 生成 full_report + homepage cards，发布 report
 *   06:25 刷新首页 / today / archive / detail pages
 *   06:30 推送 Telegram / 邮件摘要 + 网站链接（TODO）
 *
 * 使用方法:
 *   npx tsx scripts/run-daily-report.ts
 *   npx tsx scripts/run-daily-report.ts --date 2026-04-10
 *   npx tsx scripts/run-daily-report.ts --mock
 */

import { PrismaClient } from "@prisma/client";
import { collectAllHN } from "../src/lib/collectors/hn";
import { collectAllGitHub } from "../src/lib/collectors/github";
import { collectAllProductHunt } from "../src/lib/collectors/producthunt";
import { collectAllGoogleTrends } from "../src/lib/collectors/google-trends";
import { collectAllToolify } from "../src/lib/collectors/toolify";
import { collectAllTAIFT } from "../src/lib/collectors/theresanaiforthat";
import { collectAllReddit } from "../src/lib/collectors/reddit";
import { collectAllV2EX } from "../src/lib/collectors/v2ex";
import { collectAllHuggingFace } from "../src/lib/collectors/huggingface";
import { CollectedData } from "../src/lib/collectors";
import { ALL_SOLVERS, runSolver } from "../src/lib/questions";
import { QUESTION_META, QuestionData, SIGNAL_LABELS } from "../src/lib/types";

const prisma = new PrismaClient();

// ---- CLI Args ----
const args = process.argv.slice(2);
const useMock = args.includes("--mock");
const dateArg = args.find((a) => a.startsWith("--date"));
const reportDate = dateArg
  ? args[args.indexOf(dateArg) + 1]
  : new Date().toISOString().slice(0, 10);

// ---- Report Status ----
type ReportStatus = "collecting" | "generating" | "draft" | "published" | "failed";

async function main() {
  const startTime = Date.now();

  console.log("=".repeat(60));
  console.log(`Dialy Gold — Daily Report Generator`);
  console.log(`Report Date: ${reportDate}`);
  console.log(`Mode: ${useMock ? "MOCK" : "LIVE"}`);
  console.log("=".repeat(60));

  // Delete existing report for this date (idempotent re-run)
  await prisma.report.deleteMany({ where: { reportDate } });

  // Create report shell with status=collecting
  let report = await prisma.report.create({
    data: {
      reportDate,
      title: `Dialy Gold — ${reportDate}`,
      summary: "",
      status: "collecting" as ReportStatus,
    },
  });
  const reportId = report.id;
  console.log(`\nReport created: ${reportId} (status=collecting)`);

  try {
    // ================================================================
    // Phase 1: 抓原始数据
    // ================================================================
    console.log("\n" + "─".repeat(60));
    console.log("Phase 1: 抓原始数据");
    console.log("─".repeat(60));

    let collectedData: CollectedData;
    const sourceAvailability: Record<string, boolean> = {};

    if (useMock) {
      collectedData = getMockCollectedData();
      sourceAvailability.hn_top = true;
      sourceAvailability.hn_show = true;
      sourceAvailability.hn_ask = true;
      sourceAvailability.hn_best = true;
      sourceAvailability.hn_comments = true;
      sourceAvailability.github_trending = true;
      sourceAvailability.producthunt = true;
      sourceAvailability.google_trends = false;
      sourceAvailability.toolify = true;
      sourceAvailability.taift = true;
      sourceAvailability.reddit = true;
      sourceAvailability.v2ex = true;
      sourceAvailability.huggingface = true;
    } else {
      collectedData = await collectLiveData(sourceAvailability);
    }

    logPhaseResult("Source availability", sourceAvailability);

    // ================================================================
    // Phase 2: 补充信息 + 标准化
    // (Currently combined with Phase 1 — collectors already fetch details)
    // ================================================================
    console.log("\n" + "─".repeat(60));
    console.log("Phase 2: 标准化 + 去重 + 落库原始数据");
    console.log("─".repeat(60));

    await saveRawItems(collectedData);

    // Count source stats
    const stats = computeSourceStats(collectedData);
    console.log(`  HN: ${stats.hnTotal} stories, ${stats.commentCount} comments`);
    console.log(`  GitHub: ${stats.ghCount} repos`);
    console.log(`  Product Hunt: ${stats.phCount} posts`);
    console.log(`  Google Trends: ${stats.trendsCount} items`);
    console.log(`  Toolify.ai: ${stats.toolifyCount} tools`);
    console.log(`  TAIFT: ${stats.taiftCount} tools`);
    console.log(`  Reddit: ${stats.redditCount} posts`);
    console.log(`  V2EX: ${stats.v2exCount} topics`);
    console.log(`  HuggingFace: ${stats.huggingfaceCount} models`);

    // Update status to generating
    await updateReportStatus(reportId, "generating");

    // ================================================================
    // Phase 3: 逐题跑 Question Solvers（每题独立）
    // ================================================================
    console.log("\n" + "─".repeat(60));
    console.log("Phase 3: 逐题跑 Question Solvers");
    console.log("─".repeat(60));

    const questions: QuestionData[] = [];
    const failedQuestions: string[] = [];

    for (let i = 0; i < ALL_SOLVERS.length; i++) {
      const solver = ALL_SOLVERS[i];
      try {
        console.log(`  [${i + 1}/${ALL_SOLVERS.length}] ${solver.key}: ${solver.title.slice(0, 45)}...`);
        const result = await runSolver(solver, collectedData, sourceAvailability, i);
        questions.push(result);
        console.log(`    → ${result.signalLabel} (${result.sourceLabels.join(", ")})`);
      } catch (err) {
        console.error(`    ✗ ${solver.key} FAILED:`, err instanceof Error ? err.message : err);
        failedQuestions.push(solver.key);

        // Fallback: 生成一个 ⚪ 空结果，不让整份报告挂掉
        questions.push({
          id: `${solver.key}-${reportDate.replace(/-/g, "")}`,
          questionKey: solver.key,
          sectionKey: solver.section,
          questionTitle: solver.title,
          signalScore: 0,
          signalLabel: SIGNAL_LABELS[0],
          sourceLabels: [],
          answerMd: "本期数据不足，无法直接回答此问题。将在下一期补充。",
          takeawayMd: "⚪ 数据源缺失，暂无结论。",
          sortOrder: i,
        });
      }
    }

    // ================================================================
    // Phase 4: 质量检查
    // ================================================================
    console.log("\n" + "─".repeat(60));
    console.log("Phase 4: 质量检查");
    console.log("─".repeat(60));

    const qualityReport = runQualityCheck(questions, sourceAvailability, failedQuestions, stats);
    console.log(qualityReport.summary);

    // If critical failure (e.g. no data at all), mark as failed
    if (qualityReport.critical) {
      console.error("\n✗ Critical quality failure — marking report as failed");
      await updateReportStatus(reportId, "failed");
      await prisma.report.update({
        where: { id: reportId },
        data: { summary: `FAILED: ${qualityReport.failReason}` },
      });
      return;
    }

    // ================================================================
    // Phase 5: 写入数据库 (status=draft)
    // ================================================================
    console.log("\n" + "─".repeat(60));
    console.log("Phase 5: 写入 questions → DB (status=draft)");
    console.log("─".repeat(60));

    // Write all questions to DB
    for (const q of questions) {
      await prisma.reportQuestion.create({
        data: {
          reportId,
          questionKey: q.questionKey,
          sectionKey: q.sectionKey,
          questionTitle: q.questionTitle,
          signalScore: q.signalScore,
          signalLabel: q.signalLabel,
          sourceLabels: JSON.stringify(q.sourceLabels),
          answerMd: q.answerMd,
          takeawayMd: q.takeawayMd,
          sortOrder: q.sortOrder,
        },
      });
    }
    console.log(`  Written ${questions.length} questions`);

    // Update summary
    const summary = buildSummary(stats, sourceAvailability);
    await prisma.report.update({
      where: { id: reportId },
      data: {
        summary,
        status: "draft" as ReportStatus,
      },
    });
    console.log(`  Report status → draft`);

    // ================================================================
    // Phase 6: 生成 Homepage Cards + 发布
    // ================================================================
    console.log("\n" + "─".repeat(60));
    console.log("Phase 6: 生成 Homepage Cards + 发布");
    console.log("─".repeat(60));

    const homepageCards = generateHomepageCards(questions, reportDate);

    for (const card of homepageCards) {
      await prisma.homepageCard.create({
        data: {
          reportId,
          cardType: card.cardType,
          questionKey: card.questionKey,
          title: card.title,
          blurb: card.blurb,
          href: card.href,
          sortOrder: card.sortOrder,
        },
      });
    }
    console.log(`  Generated ${homepageCards.length} homepage cards`);

    // Publish!
    await prisma.report.update({
      where: { id: reportId },
      data: {
        status: "published" as ReportStatus,
        publishedAt: new Date(),
      },
    });
    console.log(`  Report status → published ✓`);

    // ================================================================
    // Done
    // ================================================================
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log("\n" + "=".repeat(60));
    console.log("Report generated successfully!");
    console.log(`  ID:        ${reportId}`);
    console.log(`  Date:      ${reportDate}`);
    console.log(`  Status:    published`);
    console.log(`  Questions: ${questions.length} (${failedQuestions.length} fallback)`);
    console.log(`  Cards:     ${homepageCards.length}`);
    console.log(`  Signal:    ${countSignals(questions)}`);
    console.log(`  Time:      ${elapsed}s`);
    if (qualityReport.warnings.length > 0) {
      console.log(`  Warnings:  ${qualityReport.warnings.join("; ")}`);
    }
    console.log("=".repeat(60));

    // Phase 7: 推送提醒 (TODO)
    // console.log("\nPhase 7: 推送 Telegram / 邮件摘要");
    // await sendTelegramSummary(reportId, questions);
    // await sendEmailSummary(reportId, questions);

  } catch (err) {
    // Top-level failure — mark report as failed
    console.error("\n✗ Fatal pipeline error:", err);
    await updateReportStatus(reportId, "failed");
    throw err;
  }
}

// ================================================================
// Helper: Update report status
// ================================================================

async function updateReportStatus(id: string, status: ReportStatus) {
  await prisma.report.update({
    where: { id },
    data: { status },
  });
}

// ================================================================
// Helper: Compute source stats
// ================================================================

interface SourceStats {
  hnTotal: number;
  hnTopCount: number;
  hnShowCount: number;
  hnAskCount: number;
  hnBestCount: number;
  commentCount: number;
  ghCount: number;
  phCount: number;
  trendsCount: number;
  toolifyCount: number;
  taiftCount: number;
  redditCount: number;
  v2exCount: number;
  huggingfaceCount: number;
}

function computeSourceStats(data: CollectedData): SourceStats {
  const hnTopCount = data.hn.top?.length || 0;
  const hnShowCount = data.hn.show?.length || 0;
  const hnAskCount = data.hn.ask?.length || 0;
  const hnBestCount = data.hn.best?.length || 0;
  const commentCount = (data.hn.comments || []).reduce(
    (acc, c) => acc + c.comments.length,
    0
  );
  const ghCount =
    (data.github.weekly?.length || 0) +
    (data.github.daily?.length || 0);
  const phCount = data.producthunt.posts?.length || 0;
  const trendsCount = data.googleTrends?.trends?.length || 0;
  const toolifyCount = data.toolify?.tools?.length || 0;
  const taiftCount = data.taift?.tools?.length || 0;
  const redditCount = data.reddit?.posts?.length || 0;
  const v2exCount = data.v2ex?.topics?.length || 0;
  const huggingfaceCount = data.huggingface?.models?.length || 0;

  return {
    hnTotal: hnTopCount + hnShowCount + hnAskCount + hnBestCount,
    hnTopCount,
    hnShowCount,
    hnAskCount,
    hnBestCount,
    commentCount,
    ghCount,
    phCount,
    trendsCount,
    toolifyCount,
    taiftCount,
    redditCount,
    v2exCount,
    huggingfaceCount,
  };
}

// ================================================================
// Helper: Build summary string
// ================================================================

function buildSummary(stats: SourceStats, avail: Record<string, boolean>): string {
  const parts = [
    `HN Top ${stats.hnTopCount}`,
    `Show HN ${stats.hnShowCount}`,
    `Ask HN ${stats.hnAskCount}`,
    `Best ${stats.hnBestCount}`,
    "GitHub Trending",
    stats.phCount > 0 ? `PH Top ${stats.phCount}` : null,
    `${stats.commentCount}+ comments`,
    !avail.google_trends ? null : "Google Trends",
    stats.toolifyCount > 0 ? `Toolify ${stats.toolifyCount}` : null,
    stats.taiftCount > 0 ? `TAIFT ${stats.taiftCount}` : null,
    stats.redditCount > 0 ? `Reddit ${stats.redditCount}` : null,
    stats.v2exCount > 0 ? `V2EX ${stats.v2exCount}` : null,
    stats.huggingfaceCount > 0 ? `HuggingFace ${stats.huggingfaceCount}` : null,
  ].filter(Boolean);

  return `Data: ${parts.join(" · ")}`;
}

// ================================================================
// Helper: Quality check
// ================================================================

interface QualityReport {
  critical: boolean;
  failReason: string;
  warnings: string[];
  summary: string;
}

function runQualityCheck(
  questions: QuestionData[],
  sourceAvailability: Record<string, boolean>,
  failedQuestions: string[],
  stats: SourceStats
): QualityReport {
  const warnings: string[] = [];
  let critical = false;
  let failReason = "";

  // Check: Do we have any data at all?
  const totalSources = Object.values(sourceAvailability).filter(Boolean).length;
  if (totalSources === 0) {
    critical = true;
    failReason = "所有数据源均不可用";
  }

  // Check: Do we have HN data? (most critical source)
  if (!sourceAvailability.hn_top) {
    warnings.push("HN Top 不可用");
  }

  // Check: PH missing
  if (!sourceAvailability.producthunt) {
    warnings.push("Product Hunt 不可用");
  }

  // Check: Google Trends missing
  if (!sourceAvailability.google_trends) {
    warnings.push("Google Trends 不可用");
  }

  // Check: How many questions failed?
  if (failedQuestions.length > 0) {
    warnings.push(`${failedQuestions.length} 题 fallback: ${failedQuestions.join(", ")}`);
  }
  if (failedQuestions.length >= 10) {
    critical = true;
    failReason = `超过半数题目失败 (${failedQuestions.length}/20)`;
  }

  // Check: Q17 (hero card) has content?
  const q17 = questions.find((q) => q.questionKey === "q17");
  if (!q17 || q17.signalScore === 0) {
    warnings.push("Q17 (Hero Card) 信号为空，首页展示可能不佳");
  }

  // Check: Comments below threshold
  if (stats.commentCount < 30) {
    warnings.push(`HN 评论仅 ${stats.commentCount} 条 (目标 80+)`);
  }

  // Build summary
  const signalCounts = countSignals(questions);
  const lines = [
    `  Sources: ${totalSources}/13 available`,
    `  Questions: ${questions.length - failedQuestions.length} OK, ${failedQuestions.length} fallback`,
    `  Signals: ${signalCounts}`,
  ];
  if (warnings.length > 0) {
    lines.push(`  Warnings:`);
    for (const w of warnings) {
      lines.push(`    ⚠ ${w}`);
    }
  }
  if (critical) {
    lines.push(`  ✗ CRITICAL: ${failReason}`);
  } else {
    lines.push(`  ✓ Quality check passed`);
  }

  return {
    critical,
    failReason,
    warnings,
    summary: lines.join("\n"),
  };
}

// ================================================================
// Helper: Count signal distribution
// ================================================================

function countSignals(questions: QuestionData[]): string {
  const counts = [0, 0, 0, 0]; // ⚪, 🟢, 🟢🟢, 🟢🟢🟢
  for (const q of questions) {
    counts[q.signalScore]++;
  }
  const parts: string[] = [];
  if (counts[3] > 0) parts.push(`${counts[3]}×🟢🟢🟢`);
  if (counts[2] > 0) parts.push(`${counts[2]}×🟢🟢`);
  if (counts[1] > 0) parts.push(`${counts[1]}×🟢`);
  if (counts[0] > 0) parts.push(`${counts[0]}×⚪`);
  return parts.join(" ");
}

// ================================================================
// Helper: Generate homepage cards
// ================================================================

function generateHomepageCards(
  questions: QuestionData[],
  date: string
) {
  const heroQuestion = questions.find((q) => q.questionKey === "q17");
  const secondaryKeys = ["q3", "q6", "q13", "q18", "q20"];

  const cards = [
    {
      cardType: "hero" as const,
      questionKey: "q17",
      title: heroQuestion?.questionTitle || "今日行动建议",
      blurb: heroQuestion?.answerMd.slice(0, 250) || "",
      href: `/question/q17-${date.replace(/-/g, "")}`,
      sortOrder: 0,
    },
    ...secondaryKeys.map((qk, i) => {
      const q = questions.find((q) => q.questionKey === qk);
      const meta = QUESTION_META[qk];
      return {
        cardType: "secondary" as const,
        questionKey: qk,
        title: meta?.cardLabel || meta?.title || q?.questionTitle || qk,
        blurb: q?.answerMd.slice(0, 200) || "",
        href: `/question/${qk}-${date.replace(/-/g, "")}`,
        sortOrder: i + 1,
      };
    }),
  ];

  return cards;
}

// ================================================================
// Phase helper: Log phase results
// ================================================================

function logPhaseResult(label: string, data: Record<string, boolean>) {
  console.log(`\n  ${label}:`);
  for (const [src, avail] of Object.entries(data)) {
    console.log(`    ${avail ? "✓" : "✗"} ${src}`);
  }
}

// ================================================================
// Data Collection: Live
// ================================================================

async function collectLiveData(
  availability: Record<string, boolean>
): Promise<CollectedData> {
  // HN
  let hn;
  try {
    console.log("  [HN] Collecting...");
    hn = await collectAllHN();
    availability.hn_top = (hn.top?.length || 0) > 0;
    availability.hn_show = (hn.show?.length || 0) > 0;
    availability.hn_ask = (hn.ask?.length || 0) > 0;
    availability.hn_best = (hn.best?.length || 0) > 0;
    availability.hn_comments = (hn.comments?.length || 0) > 0;
  } catch (err) {
    console.error("  [HN] FAILED:", err instanceof Error ? err.message : err);
    hn = { top: [], show: [], ask: [], best: [], comments: [] };
    availability.hn_top = false;
    availability.hn_show = false;
    availability.hn_ask = false;
    availability.hn_best = false;
    availability.hn_comments = false;
  }

  // GitHub
  let github;
  try {
    console.log("  [GitHub] Collecting...");
    github = await collectAllGitHub();
    availability.github_trending = (github.weekly?.length || 0) > 0;
  } catch (err) {
    console.error("  [GitHub] FAILED:", err instanceof Error ? err.message : err);
    github = { weekly: [], daily: [] };
    availability.github_trending = false;
  }

  // Product Hunt
  let producthunt;
  try {
    console.log("  [PH] Collecting...");
    producthunt = await collectAllProductHunt();
    availability.producthunt = (producthunt.posts?.length || 0) > 0;
  } catch (err) {
    console.error("  [PH] FAILED:", err instanceof Error ? err.message : err);
    producthunt = { posts: [] };
    availability.producthunt = false;
  }

  // Google Trends
  let googleTrends;
  try {
    console.log("  [Google Trends] Collecting...");
    googleTrends = await collectAllGoogleTrends();
    availability.google_trends = (googleTrends.trends?.length || 0) > 0;
  } catch (err) {
    console.error("  [Google Trends] FAILED:", err instanceof Error ? err.message : err);
    googleTrends = { trends: [] };
    availability.google_trends = false;
  }

  // Toolify.ai
  let toolify;
  try {
    console.log("  [Toolify] Collecting...");
    toolify = await collectAllToolify();
    availability.toolify = (toolify.tools?.length || 0) > 0;
  } catch (err) {
    console.error("  [Toolify] FAILED:", err instanceof Error ? err.message : err);
    toolify = { tools: [] };
    availability.toolify = false;
  }

  // TAIFT
  let taift;
  try {
    console.log("  [TAIFT] Collecting...");
    taift = await collectAllTAIFT();
    availability.taift = (taift.tools?.length || 0) > 0;
  } catch (err) {
    console.error("  [TAIFT] FAILED:", err instanceof Error ? err.message : err);
    taift = { tools: [] };
    availability.taift = false;
  }

  // Reddit
  let reddit;
  try {
    console.log("  [Reddit] Collecting...");
    reddit = await collectAllReddit();
    availability.reddit = (reddit.posts?.length || 0) > 0;
  } catch (err) {
    console.error("  [Reddit] FAILED:", err instanceof Error ? err.message : err);
    reddit = { posts: [] };
    availability.reddit = false;
  }

  // V2EX
  let v2ex;
  try {
    console.log("  [V2EX] Collecting...");
    v2ex = await collectAllV2EX();
    availability.v2ex = (v2ex.topics?.length || 0) > 0;
  } catch (err) {
    console.error("  [V2EX] FAILED:", err instanceof Error ? err.message : err);
    v2ex = { topics: [] };
    availability.v2ex = false;
  }

  // HuggingFace
  let huggingface;
  try {
    console.log("  [HuggingFace] Collecting...");
    huggingface = await collectAllHuggingFace();
    availability.huggingface = (huggingface.models?.length || 0) > 0;
  } catch (err) {
    console.error("  [HuggingFace] FAILED:", err instanceof Error ? err.message : err);
    huggingface = { models: [] };
    availability.huggingface = false;
  }

  return { hn, github, producthunt, googleTrends, toolify, taift, reddit, v2ex, huggingface };
}

// ================================================================
// Save Raw Items
// ================================================================

async function saveRawItems(data: CollectedData) {
  const items: { source: string; externalId: string; payload: string }[] = [];

  // HN stories
  for (const story of [
    ...(data.hn.top || []),
    ...(data.hn.show || []),
    ...(data.hn.ask || []),
    ...(data.hn.best || []),
  ]) {
    items.push({
      source: `hn_${story.type || "story"}`,
      externalId: String(story.id),
      payload: JSON.stringify(story),
    });
  }

  // HN comments
  for (const storyComments of data.hn.comments || []) {
    for (const comment of storyComments.comments) {
      items.push({
        source: "hn_comment",
        externalId: String(comment.id),
        payload: JSON.stringify({ ...comment, storyId: storyComments.storyId }),
      });
    }
  }

  // GitHub repos
  for (const repo of [
    ...(data.github.weekly || []),
    ...(data.github.daily || []),
  ]) {
    items.push({
      source: "github_trending",
      externalId: repo.name,
      payload: JSON.stringify(repo),
    });
  }

  // PH posts
  for (const post of data.producthunt.posts || []) {
    items.push({
      source: "producthunt",
      externalId: post.id,
      payload: JSON.stringify(post),
    });
  }

  // Google Trends
  for (const trend of data.googleTrends?.trends || []) {
    items.push({
      source: "google_trends",
      externalId: trend.query,
      payload: JSON.stringify(trend),
    });
  }

  // Toolify
  for (const tool of data.toolify?.tools || []) {
    items.push({
      source: "toolify",
      externalId: tool.name,
      payload: JSON.stringify(tool),
    });
  }

  // TAIFT
  for (const tool of data.taift?.tools || []) {
    items.push({
      source: "taift",
      externalId: tool.name,
      payload: JSON.stringify(tool),
    });
  }

  // Reddit
  for (const post of data.reddit?.posts || []) {
    items.push({
      source: "reddit",
      externalId: post.id,
      payload: JSON.stringify(post),
    });
  }

  // V2EX
  for (const topic of data.v2ex?.topics || []) {
    items.push({
      source: "v2ex",
      externalId: String(topic.id),
      payload: JSON.stringify(topic),
    });
  }

  // HuggingFace
  for (const model of data.huggingface?.models || []) {
    items.push({
      source: "huggingface",
      externalId: model.modelId,
      payload: JSON.stringify(model),
    });
  }

  // Upsert each item
  let saved = 0;
  for (const item of items) {
    try {
      await prisma.rawItem.upsert({
        where: {
          source_externalId: {
            source: item.source,
            externalId: item.externalId,
          },
        },
        update: { payload: item.payload },
        create: item,
      });
      saved++;
    } catch {
      // Ignore duplicates
    }
  }

  console.log(`  Saved ${saved}/${items.length} raw items`);
}

// ================================================================
// Mock Data
// ================================================================

function getMockCollectedData(): CollectedData {
  return {
    hn: {
      top: [
        { id: 1, type: "story", title: "Show HN: Is Hormuz open yet?", score: 450, descendants: 197, by: "anonfunction", time: Date.now() / 1000, url: "https://ishormuzopenyet.com" },
        { id: 2, type: "story", title: "Veracrypt project update", score: 1253, descendants: 487, by: "user123", time: Date.now() / 1000 },
        { id: 3, type: "story", title: "Reallocating $100/Month Claude Code Spend to Zed and OpenRouter", score: 299, descendants: 205, by: "dev_user", time: Date.now() / 1000 },
        { id: 4, type: "story", title: "EFF is leaving X", score: 1153, descendants: 967, by: "eff", time: Date.now() / 1000 },
        { id: 5, type: "story", title: "Git commands I run before reading any code", score: 2216, descendants: 300, by: "coder", time: Date.now() / 1000 },
      ],
      show: [
        { id: 10, type: "story", title: "Show HN: Is Hormuz open yet?", score: 450, descendants: 197, by: "anonfunction", time: Date.now() / 1000, url: "https://ishormuzopenyet.com" },
        { id: 11, type: "story", title: "Show HN: CSS Studio – Design by hand, code by agent", score: 142, descendants: 94, by: "SirHound", time: Date.now() / 1000 },
        { id: 12, type: "story", title: "Show HN: I built a Cargo-like build tool for C/C++", score: 123, descendants: 112, by: "randerson_112", time: Date.now() / 1000 },
      ],
      ask: [
        { id: 20, type: "story", title: "Ask HN: How do you handle marketing as a solo technical founder?", score: 132, descendants: 99, by: "solodev", time: Date.now() / 1000 },
        { id: 21, type: "story", title: "Ask HN: What are you building that's not AI related?", score: 119, descendants: 140, by: "curious", time: Date.now() / 1000 },
      ],
      best: [
        { id: 30, type: "story", title: "Claude mixes up who said what", score: 413, descendants: 325, by: "user_a", time: Date.now() / 1000 },
        { id: 31, type: "story", title: "Help Keep Thunderbird Alive", score: 524, descendants: 200, by: "mozilla_fan", time: Date.now() / 1000 },
      ],
      comments: [],
    },
    github: {
      weekly: [
        { name: "NousResearch/hermes-agent", description: "The agent that grows with you", language: "Python", stars: 25000, starsToday: 19765, forks: 1200, url: "https://github.com/NousResearch/hermes-agent" },
        { name: "siddharthvaddem/openscreen", description: "Open source Screen Studio alternative", language: "TypeScript", stars: 15000, starsToday: 12278, forks: 500, url: "https://github.com/siddharthvaddem/openscreen" },
        { name: "Yeachan-Heo/oh-my-codex", description: "Hooks, agent teams, HUD for OpenAI Codex", language: "TypeScript", stars: 12000, starsToday: 9737, forks: 400, url: "https://github.com/Yeachan-Heo/oh-my-codex" },
        { name: "claude-howto/claude-howto", description: "Visual example-driven guide for Claude Code", language: "Python", stars: 9000, starsToday: 7342, forks: 300, url: "https://github.com/claude-howto/claude-howto" },
        { name: "Yeachan-Heo/oh-my-claudecode", description: "Teams-first multi-agent orchestration for Claude Code", language: "TypeScript", stars: 7000, starsToday: 5219, forks: 200, url: "https://github.com/Yeachan-Heo/oh-my-claudecode" },
      ],
      daily: [
        { name: "google-ai-edge/LiteRT-LM", description: "On-device LLM runtime", language: "C++", stars: 3000, starsToday: 2157, forks: 100, url: "https://github.com/google-ai-edge/LiteRT-LM" },
      ],
    },
    producthunt: {
      posts: [
        { id: "ph1", name: "Brila", tagline: "Generate landing pages from Google Maps reviews", url: "https://www.producthunt.com/posts/brila", votesCount: 1044, commentsCount: 50, website: "", topics: ["AI", "Marketing"], thumbnail: "", createdAt: new Date().toISOString() },
        { id: "ph2", name: "Offsite", tagline: "Human + agent hybrid teams", url: "https://www.producthunt.com/posts/offsite", votesCount: 454, commentsCount: 30, website: "", topics: ["AI Agent", "Productivity"], thumbnail: "", createdAt: new Date().toISOString() },
        { id: "ph3", name: "Grass", tagline: "Dedicated VM for coding agents", url: "https://www.producthunt.com/posts/grass", votesCount: 259, commentsCount: 20, website: "", topics: ["Developer Tools", "AI Coding"], thumbnail: "", createdAt: new Date().toISOString() },
        { id: "ph4", name: "AgentMail", tagline: "Email inbox for AI agents", url: "https://www.producthunt.com/posts/agentmail", votesCount: 197, commentsCount: 15, website: "", topics: ["AI Agent", "API"], thumbnail: "", createdAt: new Date().toISOString() },
        { id: "ph5", name: "Startups.RIP", tagline: "Rebuild 1,738+ dead YC startups with AI", url: "https://www.producthunt.com/posts/startups-rip", votesCount: 181, commentsCount: 10, website: "", topics: ["AI", "Startup"], thumbnail: "", createdAt: new Date().toISOString() },
      ],
    },
    googleTrends: {
      trends: [],
    },
    toolify: {
      tools: [
        { name: "ChatGPT", url: "https://www.toolify.ai/zh/tool/chatgpt", category: "AI Chatbot", rank: 1, description: "OpenAI's conversational AI" },
        { name: "Midjourney", url: "https://www.toolify.ai/zh/tool/midjourney", category: "AI Image", rank: 2, description: "AI image generation" },
        { name: "Claude", url: "https://www.toolify.ai/zh/tool/claude", category: "AI Chatbot", rank: 3, description: "Anthropic's AI assistant" },
        { name: "Cursor", url: "https://www.toolify.ai/zh/tool/cursor", category: "AI Coding", rank: 4, description: "AI-first code editor" },
        { name: "Perplexity", url: "https://www.toolify.ai/zh/tool/perplexity", category: "AI Search", rank: 5, description: "AI-powered search engine" },
      ],
    },
    taift: {
      tools: [
        { name: "ScreenPipe", url: "https://theresanaiforthat.com/ai/screenpipe/", description: "24/7 screen & mic recording for AI context", category: "Productivity", saves: 342 },
        { name: "BoltAI", url: "https://theresanaiforthat.com/ai/boltai/", description: "Native AI app for Mac with all LLMs", category: "Developer Tools", saves: 256 },
        { name: "Pieces", url: "https://theresanaiforthat.com/ai/pieces/", description: "AI-enabled developer productivity tool", category: "Developer Tools", saves: 189 },
        { name: "Dify", url: "https://theresanaiforthat.com/ai/dify/", description: "Open-source LLM app development platform", category: "AI Platform", saves: 445 },
        { name: "Replit Agent", url: "https://theresanaiforthat.com/ai/replit-agent/", description: "AI-powered software creation", category: "AI Coding", saves: 512 },
      ],
    },
    reddit: {
      posts: [
        { id: "r1", title: "Just hit $5k MRR with my boring SaaS", score: 342, numComments: 87, selftext: "I built a simple invoice tool for freelancers...", url: "https://reddit.com/r/SideProject/r1", subreddit: "SideProject", createdUtc: Date.now() / 1000, author: "indie_dev_42" },
        { id: "r2", title: "Why I switched from Stripe to Lemon Squeezy", score: 215, numComments: 63, selftext: "Stripe's compliance requirements were killing my solo operation...", url: "https://reddit.com/r/indiehackers/r2", subreddit: "indiehackers", createdUtc: Date.now() / 1000, author: "bootstrapper99" },
        { id: "r3", title: "My SaaS failed because I built features nobody asked for", score: 567, numComments: 124, selftext: "6 months of building, $0 revenue. Here's what I learned...", url: "https://reddit.com/r/SaaS/r3", subreddit: "SaaS", createdUtc: Date.now() / 1000, author: "failed_founder" },
        { id: "r4", title: "The tools I use to run my one-person SaaS", score: 189, numComments: 45, selftext: "Stack: Next.js, Supabase, Vercel, Resend...", url: "https://reddit.com/r/SideProject/r4", subreddit: "SideProject", createdUtc: Date.now() / 1000, author: "solo_saas" },
        { id: "r5", title: "Is AI coding actually saving anyone time?", score: 298, numComments: 156, selftext: "I've been using Cursor for 3 months and I'm not sure it's faster...", url: "https://reddit.com/r/webdev/r5", subreddit: "webdev", createdUtc: Date.now() / 1000, author: "skeptical_dev" },
      ],
    },
    v2ex: {
      topics: [
        { id: 1001, title: "独立开发者用 DeepSeek 替代 GPT-4 省了多少钱？", content: "之前每月 API 费用 $200+，换了 DeepSeek 之后...", replies: 89, node: "programmer", member: "zhangsan", created: Date.now() / 1000, url: "https://www.v2ex.com/t/1001" },
        { id: 1002, title: "小程序还值得做吗？2026 年的数据", content: "微信小程序日活还在涨，但获客成本也在涨...", replies: 56, node: "create", member: "indie_cn", created: Date.now() / 1000, url: "https://www.v2ex.com/t/1002" },
        { id: 1003, title: "Cursor vs Claude Code 实测对比", content: "两个都用了一个月，说说真实感受...", replies: 124, node: "programmer", member: "coder_lisi", created: Date.now() / 1000, url: "https://www.v2ex.com/t/1003" },
        { id: 1004, title: "出海做 SaaS 的坑：支付、合规、客服", content: "做了半年海外 SaaS 的经验总结...", replies: 67, node: "create", member: "saas_abroad", created: Date.now() / 1000, url: "https://www.v2ex.com/t/1004" },
      ],
    },
    huggingface: {
      models: [
        { modelId: "deepseek-ai/DeepSeek-V3", downloads: 2500000, likes: 8900, pipelineTag: "text-generation", tags: ["transformers", "text-generation", "zh", "en"], lastModified: new Date().toISOString() },
        { modelId: "Qwen/Qwen2.5-72B-Instruct", downloads: 1800000, likes: 5200, pipelineTag: "text-generation", tags: ["transformers", "text-generation", "multilingual"], lastModified: new Date().toISOString() },
        { modelId: "black-forest-labs/FLUX.1-dev", downloads: 3200000, likes: 12000, pipelineTag: "text-to-image", tags: ["diffusers", "text-to-image"], lastModified: new Date().toISOString() },
        { modelId: "openai/whisper-large-v3-turbo", downloads: 5000000, likes: 3800, pipelineTag: "automatic-speech-recognition", tags: ["transformers", "speech"], lastModified: new Date().toISOString() },
        { modelId: "microsoft/phi-4", downloads: 900000, likes: 4100, pipelineTag: "text-generation", tags: ["transformers", "text-generation", "small-model"], lastModified: new Date().toISOString() },
      ],
    },
  };
}

// ---- Run ----
main()
  .catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
