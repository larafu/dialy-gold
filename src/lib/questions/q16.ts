import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q16: 今天全球开发者社区讨论的话题里，中国和海外有什么明显的温差？
 * Now uses V2EX data for the China side.
 */
export const q16Solver: QuestionSolver = {
  key: "q16",
  section: "trends",
  title: "今天全球开发者社区讨论的话题里，中国和海外有什么明显的温差？",
  primarySources: ["hn_top", "github_trending", "producthunt", "v2ex"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.best || []),
    ];
    const ghRepos = [...(data.github.weekly || []), ...(data.github.daily || [])];
    const v2exTopics = data.v2ex?.topics || [];

    if (allStories.length === 0 && ghRepos.length === 0 && v2exTopics.length === 0) {
      return {
        answerMd: "本期无法回答 — 数据不可用。",
        takeawayMd: "数据缺失。",
      };
    }

    let answerMd = "";

    // === V2EX: Real China developer community data ===
    if (v2exTopics.length > 0) {
      answerMd += "**V2EX 热门话题（中国开发者社区）：**\n\n";
      const topV2ex = [...v2exTopics]
        .sort((a, b) => b.replies - a.replies)
        .slice(0, 8);
      for (const topic of topV2ex) {
        answerMd += `- **${topic.title}**（${topic.replies} 回复，${topic.node}）\n`;
      }
      answerMd += "\n";
    }

    // === HN/PH: Western community hot topics ===
    const hnTop = [...allStories]
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 5);

    if (hnTop.length > 0) {
      answerMd += "**HN 热门话题（海外开发者社区）：**\n\n";
      for (const story of hnTop) {
        answerMd += `- **${story.title}**（${story.score} 分）\n`;
      }
      answerMd += "\n";
    }

    // === Cross-market analysis ===
    const allTitles = allStories.map((s) => (s.title || "").toLowerCase()).join(" ");
    const v2exTitles = v2exTopics.map((t) => t.title.toLowerCase()).join(" ");

    // Topics hot overseas but potentially cold in China
    const westernOnly: string[] = [];
    if (allTitles.includes("eff") || allTitles.includes("twitter") || allTitles.includes("leaving x"))
      westernOnly.push("EFF/Twitter/X 迁移 — 中国不使用这些平台");
    if (allTitles.includes("freebsd") || allTitles.includes("openbsd"))
      westernOnly.push("FreeBSD/OpenBSD — 中国开发者更多用 Linux");
    if (allTitles.includes("gdpr") || allTitles.includes("privacy"))
      westernOnly.push("GDPR/隐私法规 — 中国有不同的数据保护框架");

    // Topics potentially hotter in China
    const chinaHot: string[] = [];
    const ghNames = ghRepos.map((r) => r.name.toLowerCase());
    if (ghNames.some((n) => n.includes("deepseek") || n.includes("qwen") || n.includes("yi")))
      chinaHot.push("国产大模型（DeepSeek、Qwen、Yi）在 GitHub 增长");
    if (v2exTitles.includes("小程序") || v2exTitles.includes("微信"))
      chinaHot.push("小程序/微信生态 — 海外 HN/PH 几乎不讨论");
    if (v2exTitles.includes("出海"))
      chinaHot.push("出海（Go Global）— 中国开发者特有的话题");
    if (v2exTitles.includes("deepseek") || v2exTitles.includes("国产"))
      chinaHot.push("国产 AI 替代品讨论 — 成本优势显著");

    if (westernOnly.length > 0) {
      answerMd += "**海外热门但中国可能温度低的话题：**\n\n";
      for (const t of westernOnly) {
        answerMd += `- ${t}\n`;
      }
      answerMd += "\n";
    }

    if (chinaHot.length > 0) {
      answerMd += "**中国更热但 HN/PH 上看不到的话题：**\n\n";
      for (const t of chinaHot) {
        answerMd += `- ${t}\n`;
      }
    }

    if (v2exTopics.length === 0) {
      answerMd += "\n（注：V2EX 数据暂不可用，中国侧分析基于推断。）\n";
    }

    const takeawayMd =
      "跨市场信息差 = 套利机会。海外火但中国没有替代品的工具，或者中国开发者在讨论但海外还没注意到的趋势，都是独立开发者的金矿。";

    return { answerMd, takeawayMd };
  },
};
