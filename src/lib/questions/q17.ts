import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q17: 如果我今天只有 2 小时做 side project，基于今天的数据，我应该做什么？
 */
export const q17Solver: QuestionSolver = {
  key: "q17",
  section: "action",
  title:
    "如果我今天只有 2 小时做 side project，基于今天的数据，我应该做什么？",
  primarySources: ["hn_top", "github_trending", "producthunt", "reddit", "huggingface"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    // This question synthesizes signals from all sources to recommend an action.
    // In production, this would use Claude API for synthesis.
    // For now, we use heuristic-based analysis.

    const signals: string[] = [];

    // Find the biggest HN discussion (pain point = opportunity)
    const hnTop = [...(data.hn.top || [])].sort(
      (a, b) => (b.descendants || 0) - (a.descendants || 0)
    );
    if (hnTop.length > 0) {
      const hottest = hnTop[0];
      const hnLink = `https://news.ycombinator.com/item?id=${hottest.id}`;
      signals.push(
        `HN 最热讨论：[${hottest.title}](${hottest.url || hnLink})（${hottest.descendants} 评论，${hottest.score} 分）[HN讨论](${hnLink})`
      );
    }

    // Find fastest growing GitHub project
    const ghTop = [...(data.github.weekly || [])].sort(
      (a, b) => b.starsToday - a.starsToday
    );
    if (ghTop.length > 0) {
      signals.push(
        `GitHub 增长最快：[${ghTop[0].name}](${ghTop[0].url})（周增 ${ghTop[0].starsToday} stars，总 ⭐${ghTop[0].stars}）— ${ghTop[0].description?.slice(0, 80) || ""}`
      );
    }

    // Find PH top product
    const phTop = [...(data.producthunt.posts || [])].sort(
      (a, b) => b.votesCount - a.votesCount
    );
    if (phTop.length > 0 && phTop[0].votesCount > 0) {
      signals.push(
        `PH 最热产品：[${phTop[0].name}](${phTop[0].url})（${phTop[0].votesCount} 票）— ${phTop[0].tagline}`
      );
    }

    // Reddit top discussion
    const redditTop = [...(data.reddit?.posts || [])].sort(
      (a, b) => b.numComments - a.numComments
    );
    if (redditTop.length > 0) {
      signals.push(
        `Reddit 最热讨论：r/${redditTop[0].subreddit} — [${redditTop[0].title}](${redditTop[0].url})（${redditTop[0].numComments} 评论）`
      );
      if (redditTop[0].selftext.length > 50) {
        signals.push(`  > Reddit 原文: "${redditTop[0].selftext.slice(0, 400)}"`);
      }
    }

    // HuggingFace trending model
    const hfTop = [...(data.huggingface?.models || [])].sort(
      (a, b) => b.likes - a.likes
    );
    if (hfTop.length > 0) {
      signals.push(
        `HF 热门模型：[${hfTop[0].modelId}](https://huggingface.co/${hfTop[0].modelId})（${hfTop[0].likes} likes，${hfTop[0].pipelineTag || "N/A"}）`
      );
    }

    let answerMd = "**推荐行动：基于今天的数据信号**\n\n";
    answerMd += "**关键信号：**\n";
    for (const sig of signals) {
      answerMd += `- ${sig}\n`;
    }
    answerMd += "\n";

    // Generate recommendation based on available data
    if (ghTop.length > 0 && hnTop.length > 0) {
      const topRepo = ghTop[0];
      answerMd += `**具体建议（2小时版本）：**\n\n`;
      answerMd += `1. 围绕 ${topRepo.name} 生态做一个小工具或增强插件\n`;
      answerMd += `2. 关注 HN 讨论中用户抱怨最多的痛点\n`;
      answerMd += `3. 用 1 小时做 MVP，用 1 小时写 README + 发 Show HN\n\n`;
      answerMd += `**变现路径：** 免费开源核心功能 → 付费版提供增值服务。`;
    } else {
      answerMd += `数据有限。建议：浏览今天的 HN Top 和 GitHub Trending，找到一个你能快速构建 MVP 的机会。`;
    }

    const takeawayMd = signals.length > 0
      ? `今天最强的信号来自 ${signals.length} 个数据源。关键是快速行动——做一个 2 小时的 MVP 比规划一个完美产品更有价值。`
      : "数据不足以给出具体建议。建议直接浏览 HN 首页寻找灵感。";

    return { answerMd, takeawayMd };
  },
};
