import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q20: 今天 Product Hunt 上哪些产品和开发者工具领域重叠？
 */
export const q20Solver: QuestionSolver = {
  key: "q20",
  section: "discovery",
  title:
    "今天 Product Hunt 上哪些产品和开发者工具领域重叠？它们的定位和竞合关系是什么？",
  primarySources: ["producthunt", "github_trending", "hn_top"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const phPosts = data.producthunt.posts || [];

    if (phPosts.length === 0) {
      return {
        answerMd: "本期无法回答 — Product Hunt 数据不可用。",
        takeawayMd: "数据缺失，无法生成洞察。",
      };
    }

    // Filter PH posts related to dev tools
    const devToolKeywords = [
      "developer",
      "code",
      "coding",
      "api",
      "sdk",
      "cli",
      "devtool",
      "dev tool",
      "open source",
      "github",
      "deploy",
      "build",
      "debug",
      "ai agent",
      "ai coding",
      "automation",
    ];

    const devRelated = phPosts.filter((post) => {
      const text = `${post.name} ${post.tagline} ${post.topics.join(" ")}`.toLowerCase();
      return devToolKeywords.some((kw) => text.includes(kw));
    });

    // Compare with GitHub trending
    const ghRepos = data.github.weekly || [];

    let answerMd = "";

    if (devRelated.length > 0) {
      answerMd += `**Product Hunt 上的开发者工具类产品（今日）：**\n\n`;
      answerMd += "| 产品 | 票数 | 定位 | 话题 |\n";
      answerMd += "|------|------|------|------|\n";

      for (const post of devRelated.slice(0, 10)) {
        answerMd += `| ${post.name} | ${post.votesCount} | ${post.tagline.slice(
          0,
          50
        )} | ${post.topics.slice(0, 3).join(", ")} |\n`;
      }
    } else {
      answerMd += "今天 Product Hunt 上没有明显的开发者工具类产品上榜。\n";
    }

    // Cross-reference with GitHub
    if (ghRepos.length > 0 && devRelated.length > 0) {
      answerMd += `\n\n**GitHub Trending 与 PH 的交叉领域：**\n\n`;

      // Group by rough category
      const categories: Record<string, { ph: string[]; gh: string[] }> = {};

      for (const post of devRelated) {
        const cat = guessCategory(post.tagline + " " + post.topics.join(" "));
        if (!categories[cat]) categories[cat] = { ph: [], gh: [] };
        categories[cat].ph.push(post.name);
      }

      for (const repo of ghRepos.slice(0, 10)) {
        const cat = guessCategory(repo.description || "");
        if (!categories[cat]) categories[cat] = { ph: [], gh: [] };
        categories[cat].gh.push(repo.name);
      }

      for (const [cat, items] of Object.entries(categories)) {
        if (items.ph.length > 0 && items.gh.length > 0) {
          answerMd += `- **${cat}**: PH 上有 ${items.ph.join(
            ", "
          )}；GitHub 上有 ${items.gh.join(", ")}\n`;
        }
      }
    }

    const takeawayMd =
      devRelated.length > 0
        ? `今天 PH 上有 ${devRelated.length} 个开发者工具类产品。Product Hunt + Show HN + GitHub 三渠道同时发布是获取开发者关注的最佳策略。`
        : "今天 PH 上缺少开发者工具类产品。可能是一个发布窗口期。";

    return { answerMd, takeawayMd };
  },
};

function guessCategory(text: string): string {
  const t = text.toLowerCase();
  if (t.includes("agent") || t.includes("ai coding")) return "AI Coding";
  if (t.includes("design") || t.includes("ui") || t.includes("css"))
    return "Design Tools";
  if (t.includes("deploy") || t.includes("hosting") || t.includes("server"))
    return "Infrastructure";
  if (t.includes("api") || t.includes("backend")) return "API/Backend";
  if (t.includes("monitor") || t.includes("observ")) return "Monitoring";
  if (t.includes("open source")) return "Open Source";
  return "Other";
}
