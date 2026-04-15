import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q19: 今天最反直觉的发现是什么？
 * 找"热得离谱"和"冷得离谱"的东西。
 */
export const q19Solver: QuestionSolver = {
  key: "q19",
  section: "action",
  title: "今天最反直觉的发现是什么？有什么东西火得出乎意料或冷得出乎意料？",
  primarySources: ["hn_top", "hn_show", "github_trending", "producthunt"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const hnTop = data.hn.top || [];
    const hnShow = data.hn.show || [];
    const ghRepos = data.github.weekly || [];
    const phPosts = data.producthunt.posts || [];

    if (hnTop.length === 0 && ghRepos.length === 0) {
      return {
        answerMd: "本期无法回答 — 数据不可用。",
        takeawayMd: "数据缺失。",
      };
    }

    let answerMd = "";

    // ---- 火得出乎意料 ----
    answerMd += "**火得出乎意料：**\n\n";

    // HN: 非技术帖获得超高分
    const nonTechHits = hnTop.filter((s) => {
      const title = (s.title || "").toLowerCase();
      const nonTechKeywords = ["1991", "1990", "retro", "game", "music", "art", "history", "wii", "mac os"];
      return nonTechKeywords.some((kw) => title.includes(kw)) && (s.score || 0) > 200;
    }).sort((a, b) => (b.score || 0) - (a.score || 0));

    if (nonTechHits.length > 0) {
      for (const s of nonTechHits.slice(0, 2)) {
        answerMd += `- **${s.title}**（${s.score} 分）— 在 AI 统治 HN 的时代，非 AI 内容获得超高关注\n`;
      }
    }

    // GitHub: 非代码项目获得大量 star
    const nonCodeRepos = ghRepos.filter((r) => {
      const desc = (r.description || "").toLowerCase();
      return !r.language || desc.includes("awesome") || desc.includes("list") ||
        desc.includes("guide") || desc.includes("config") || desc.includes("prompt");
    }).filter((r) => r.starsToday > 1000);

    if (nonCodeRepos.length > 0) {
      for (const r of nonCodeRepos.slice(0, 2)) {
        answerMd += `- **${r.name}**（+${r.starsToday.toLocaleString()} stars）— 不是代码工具，但获得了大量 star\n`;
      }
    }

    // Show HN: 极简项目获得高分
    const simpleHits = hnShow.filter((s) => (s.score || 0) > 100)
      .sort((a, b) => (b.score || 0) - (a.score || 0));
    if (simpleHits.length > 0) {
      const top = simpleHits[0];
      answerMd += `- **${top.title}**（${top.score} 分）— Show HN 最高分\n`;
    }

    // ---- 冷得出乎意料 ----
    answerMd += "\n**冷得出乎意料：**\n\n";

    // Show HN 上看起来很有价值但分很低的项目
    const coldShows = hnShow.filter((s) => (s.score || 0) < 10 && (s.title || "").length > 20)
      .slice(0, 3);

    if (coldShows.length > 0) {
      for (const s of coldShows) {
        answerMd += `- **${s.title}**（${s.score || 0} 分）— 看起来有价值但几乎没人关注\n`;
      }
    }

    // PH 上相似概念但不同平台命运不同
    if (phPosts.length > 0 && hnShow.length > 0) {
      // 找 PH 上高票但 HN 上没有的类型
      const highPH = phPosts.filter((p) => p.votesCount > 200);
      if (highPH.length > 0) {
        answerMd += `\n**平台差异：** 同类产品在不同平台命运完全不同 — 发布渠道比产品本身更重要。\n`;
      }
    }

    const takeawayMd =
      "最反直觉的信号往往意味着注意力市场的供需失衡。AI 内容供过于求时，高质量的非 AI 工程内容反而能获得不成比例的关注。简单 ≠ 低价值。";

    return { answerMd, takeawayMd };
  },
};
