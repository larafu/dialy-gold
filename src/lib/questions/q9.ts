import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q9: 最近 Show HN 里获得最多关注的项目用的是什么技术栈？有没有新兴组合？
 */
export const q9Solver: QuestionSolver = {
  key: "q9",
  section: "tech",
  title: "最近 Show HN 里获得最多关注的项目用的是什么技术栈？有没有新兴组合？",
  primarySources: ["hn_show", "github_trending", "producthunt"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const showStories = [...(data.hn.show || [])].sort(
      (a, b) => (b.score || 0) - (a.score || 0)
    ).slice(0, 10);

    const ghRepos = data.github.weekly || [];
    const phPosts = data.producthunt.posts || [];

    if (showStories.length === 0 && ghRepos.length === 0) {
      return {
        answerMd: "本期无法回答 — 数据不可用。",
        takeawayMd: "数据缺失。",
      };
    }

    let answerMd = "**Show HN 热门项目技术栈分析：**\n\n";

    for (const story of showStories.slice(0, 5)) {
      answerMd += `**${story.title}**（${story.score || 0} 分，${story.descendants || 0} 评论）\n\n`;
    }

    // GitHub language distribution
    const langCounts: Record<string, number> = {};
    for (const repo of ghRepos) {
      if (repo.language) {
        langCounts[repo.language] = (langCounts[repo.language] || 0) + 1;
      }
    }

    const sortedLangs = Object.entries(langCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    if (sortedLangs.length > 0) {
      answerMd += "\n**GitHub Trending 语言分布：**\n\n";
      for (const [lang, count] of sortedLangs) {
        answerMd += `- ${lang}: ${count} 个项目\n`;
      }
    }

    // Identify emerging combos
    const combos: string[] = [];
    const ghDescriptions = ghRepos.map((r) => `${r.name} ${r.description || ""} ${r.language || ""}`.toLowerCase());
    const allText = ghDescriptions.join(" ");

    if (allText.includes("typescript") && (allText.includes("agent") || allText.includes("ai"))) {
      combos.push("TypeScript + AI Agent");
    }
    if (allText.includes("rust") && (allText.includes("cli") || allText.includes("tool"))) {
      combos.push("Rust + CLI/DevTool");
    }
    if (allText.includes("python") && allText.includes("llm")) {
      combos.push("Python + LLM");
    }

    if (combos.length > 0) {
      answerMd += `\n**新兴技术组合趋势：** ${combos.join("、")}\n`;
    }

    // PH trends
    if (phPosts.length > 0) {
      const phTopics = phPosts.flatMap((p) => p.topics);
      const topicCounts: Record<string, number> = {};
      for (const t of phTopics) {
        topicCounts[t] = (topicCounts[t] || 0) + 1;
      }
      const topTopics = Object.entries(topicCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      if (topTopics.length > 0) {
        answerMd += `\n**Product Hunt 热门话题：** ${topTopics.map(([t, c]) => `${t}(${c})`).join("、")}\n`;
      }
    }

    const takeawayMd = sortedLangs.length > 0
      ? `${sortedLangs[0][0]} 是本周 GitHub Trending 最热的语言。${combos.length > 0 ? `新兴组合：${combos.join("、")}。` : ""} 选择和当前趋势一致的技术栈能获得更多社区关注。`
      : "数据不足以分析技术栈趋势。";

    return { answerMd, takeawayMd };
  },
};
