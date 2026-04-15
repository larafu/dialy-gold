import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q2: Google Trends 上哪些 "how to" / "best tool for" 类搜索词在异常上升？
 * When Trends data available: show rising dev-related queries from relatedQueries.
 * Fallback: infer from HN high-score posts.
 */
export const q2Solver: QuestionSolver = {
  key: "q2",
  section: "discovery",
  title:
    '这周 Google Trends 上哪些 "how to" 或 "best tool for" 类搜索词在异常上升？',
  primarySources: ["google_trends", "hn_top", "hn_best"],

  async solve(data: CollectedData, sourceAvailability: Record<string, boolean>): Promise<QuestionResult> {
    const hasTrends = sourceAvailability.google_trends;
    const trends = data.googleTrends?.trends || [];

    if (hasTrends && trends.length > 0) {
      // Use actual Google Trends data
      const risingItems = trends
        .filter((t) => t.category === "rising")
        .sort((a, b) => b.growth - a.growth);

      // Separate: seed-keyword-derived (dev-relevant) vs general daily trends
      const devRelated = risingItems.filter((t) => t.seedKeyword);
      const generalTrending = risingItems.filter((t) => !t.seedKeyword);

      let answerMd = "";

      if (devRelated.length > 0) {
        answerMd += "**开发者相关上升搜索词：**\n\n";
        for (const item of devRelated.slice(0, 8)) {
          const growthLabel =
            item.growth > 1000
              ? "Breakout"
              : `+${Math.round(item.growth)}%`;
          answerMd += `- **${item.query}** — ${growthLabel}`;
          if (item.seedKeyword) {
            answerMd += `（关联词: ${item.seedKeyword}）`;
          }
          answerMd += "\n";
        }
      }

      if (generalTrending.length > 0) {
        answerMd += "\n**今日 Google 热搜（美国）中值得关注的：**\n\n";
        // Filter for potentially tech-relevant general trends
        const techKeywords = [
          "ai", "app", "tech", "code", "software", "robot",
          "startup", "launch", "tool", "developer", "api",
          "cloud", "data", "model", "open source",
        ];
        const techRelevant = generalTrending.filter((t) => {
          const lower = t.query.toLowerCase();
          return techKeywords.some((kw) => lower.includes(kw));
        });

        const toShow = techRelevant.length > 0 ? techRelevant : generalTrending;
        for (const item of toShow.slice(0, 5)) {
          const vol = item.growth > 1000000
            ? `${(item.growth / 1000000).toFixed(1)}M`
            : item.growth > 1000
              ? `${(item.growth / 1000).toFixed(0)}K`
              : `${item.growth}`;
          answerMd += `- ${item.query}（搜索量 ~${vol}+）\n`;
        }
      }

      if (!answerMd) {
        answerMd = "Google Trends 数据已接入，但本期未发现显著的开发者相关上升搜索。\n";
      }

      const topDev = devRelated[0];
      const takeawayMd = topDev
        ? `「${topDev.query}」搜索量在异常上升——说明有人在主动找解决方案。如果你能做一个解决这个需求的工具或教程，现在是好时机。`
        : "本期热搜以泛娱乐为主，开发者相关搜索暂无异常。保持观察。";

      return { answerMd, takeawayMd };
    }

    // Fallback: infer from HN high-score posts
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.best || []),
    ];

    if (allStories.length === 0) {
      return {
        answerMd: "本期无法回答 — 缺少 Google Trends 数据，且 HN 数据不可用。",
        takeawayMd: "数据缺失。",
      };
    }

    const howToKeywords = ["how to", "best", "guide", "tutorial", "learn", "replace", "alternative", "vs"];
    const uniqueMap = new Map(allStories.map((s) => [s.id, s]));
    const unique = Array.from(uniqueMap.values());

    const relevant = unique
      .filter((s) => {
        const title = (s.title || "").toLowerCase();
        return howToKeywords.some((kw) => title.includes(kw));
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 5);

    const topByScore = [...unique]
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 10);

    let answerMd = "**本期无法直接回答** — Google Trends 暂时不可用（网络问题）。\n\n";
    answerMd += "但从 HN 讨论推断，以下搜索需求可能在上升：\n\n";

    if (relevant.length > 0) {
      for (const story of relevant) {
        answerMd += `- 「${story.title}」（${story.score} 分）\n`;
      }
    } else {
      for (const story of topByScore.slice(0, 5)) {
        answerMd += `- 「${story.title}」（${story.score} 分）可能推动相关 how-to 搜索\n`;
      }
    }

    const takeawayMd =
      "尽管缺少 Google Trends 数据，HN 高分帖的主题往往领先搜索趋势 1-2 周。关注高评论帖中反复出现的工具名和技术词。";

    return { answerMd, takeawayMd };
  },
};
