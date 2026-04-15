import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q6: 这周 GitHub Trending 里增长最快的开发者工具/框架是什么？
 */
export const q6Solver: QuestionSolver = {
  key: "q6",
  section: "tech",
  title:
    "这周 GitHub Trending 里增长最快的开发者工具/框架是什么？解决什么问题？",
  primarySources: ["github_trending", "hn_top"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const weekly = data.github.weekly;

    if (!weekly || weekly.length === 0) {
      return {
        answerMd: "本期无法回答 — GitHub Trending 数据不可用。",
        takeawayMd: "数据缺失，无法生成洞察。",
      };
    }

    // Filter for developer tools (heuristic: TypeScript, Go, Rust, or tool-related descriptions)
    const devToolKeywords = [
      "cli",
      "tool",
      "framework",
      "sdk",
      "library",
      "editor",
      "ide",
      "debug",
      "build",
      "deploy",
      "test",
      "lint",
      "format",
      "dev",
      "code",
      "agent",
      "plugin",
      "extension",
    ];

    const devTools = weekly.filter((repo) => {
      const desc = (repo.description || "").toLowerCase();
      const name = repo.name.toLowerCase();
      return devToolKeywords.some(
        (kw) => desc.includes(kw) || name.includes(kw)
      );
    });

    const topTools = (devTools.length > 0 ? devTools : weekly)
      .sort((a, b) => b.starsToday - a.starsToday)
      .slice(0, 6);

    let answerMd = "开发者工具/框架类增长最快的项目：\n\n";
    answerMd += "| 项目 | 语言 | 周增 | 总 Stars | 描述 |\n";
    answerMd += "|------|------|------|---------|------|\n";

    for (const repo of topTools) {
      answerMd += `| [${repo.name}](${repo.url}) | ${
        repo.language || "N/A"
      } | +${repo.starsToday.toLocaleString()} | ${repo.stars.toLocaleString()} | ${
        (repo.description || "").slice(0, 60)
      } |\n`;
    }

    // Cross reference with HN
    const hnTitles = (data.hn.top || []).map((s) =>
      (s.title || "").toLowerCase()
    );
    const hnMentioned = topTools.filter((repo) =>
      hnTitles.some((t) =>
        t.includes(repo.name.split("/")[1]?.toLowerCase() || "xxx")
      )
    );

    if (hnMentioned.length > 0) {
      answerMd += `\n\n同时在 HN 首页讨论的项目：${hnMentioned
        .map((r) => r.name)
        .join("、")}`;
    }

    const top = topTools[0];
    const takeawayMd = top
      ? `增长最快的开发者工具是 ${top.name}（周增 ${top.starsToday.toLocaleString()} stars）。快速增长的 GitHub 项目通常预示着新的工具链趋势。`
      : "本周缺少突出的开发者工具增长。";

    return { answerMd, takeawayMd };
  },
};
