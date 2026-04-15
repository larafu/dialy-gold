import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q3: 最近有没有 GitHub 上 star 增长极快但还没有商业化版本的开源项目？
 */
export const q3Solver: QuestionSolver = {
  key: "q3",
  section: "discovery",
  title:
    "最近有没有 GitHub 上 star 增长极快但还没有商业化版本的开源项目？",
  primarySources: ["github_trending", "hn_show", "producthunt", "toolify"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const weekly = data.github.weekly;

    if (!weekly || weekly.length === 0) {
      return {
        answerMd: "本期无法回答 — GitHub Trending 数据不可用。",
        takeawayMd: "数据缺失，无法生成洞察。",
      };
    }

    // Sort by starsToday (weekly growth)
    const top = [...weekly]
      .sort((a, b) => b.starsToday - a.starsToday)
      .slice(0, 8);

    let answerMd = "本周 GitHub 爆发性增长项目：\n\n";

    for (const repo of top) {
      answerMd += `**${repo.name}**`;
      if (repo.language) answerMd += `（${repo.language}`;
      answerMd += `，本周 +${repo.starsToday.toLocaleString()} stars`;
      if (repo.language) answerMd += `）`;
      else answerMd += "";
      answerMd += ` — ${repo.description || "无描述"}\n\n`;
    }

    // Check for PH overlap (potential commercialized ones)
    const phNames = data.producthunt.posts.map((p) =>
      p.name.toLowerCase()
    );
    const nonCommercial = top.filter(
      (repo) =>
        !phNames.some((ph) =>
          repo.name.toLowerCase().includes(ph)
        )
    );

    if (nonCommercial.length < top.length) {
      answerMd += `\n注意：部分项目已在 Product Hunt 上出现商业化版本。`;
    }

    // Cross-reference with Toolify (AI tool rankings)
    const toolifyTools = data.toolify?.tools || [];
    if (toolifyTools.length > 0) {
      const toolifyNames = toolifyTools.map((t) => t.name.toLowerCase());
      const aiOverlaps = top.filter((repo) =>
        toolifyNames.some((name) =>
          repo.name.toLowerCase().includes(name) ||
          name.includes(repo.name.toLowerCase().split("/").pop() || "xxx")
        )
      );
      if (aiOverlaps.length > 0) {
        answerMd += `\n\n在 Toolify.ai AI 工具排行榜上也出现的项目：${aiOverlaps
          .map((r) => r.name)
          .join("、")}。这些项目已有商业化竞品，可考虑差异化切入。`;
      }
    }

    const takeawayMd =
      top.length > 0
        ? `最值得关注的是 ${top[0].name}（周增 ${top[0].starsToday.toLocaleString()} stars）。考虑基于热门开源项目构建增值服务或插件。`
        : "本周 GitHub Trending 缺少突破性项目。";

    return { answerMd, takeawayMd };
  },
};
