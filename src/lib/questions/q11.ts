import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q11: 最近 GitHub 上有没有老项目突然复活（star 暴涨）？
 * 找 rebrand / re-positioning / 旧项目二次增长。
 */
export const q11Solver: QuestionSolver = {
  key: "q11",
  section: "competitive",
  title: "最近 GitHub 上有没有老项目突然复活（star 暴涨）？是什么事件触发的？",
  primarySources: ["github_trending", "hn_top"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const ghRepos = data.github.weekly || [];

    if (ghRepos.length === 0) {
      return {
        answerMd: "本期无法回答 — GitHub Trending 数据不可用。",
        takeawayMd: "数据缺失。",
      };
    }

    // 找 "老项目暴涨" — 高 starsToday/stars 比 = 可能是复活项目
    // 或 total stars 已经很高但 starsToday 也很高
    const revived = ghRepos
      .filter((r) => {
        const ratio = r.starsToday / Math.max(r.stars, 1);
        return ratio > 0.1 || (r.stars > 5000 && r.starsToday > 500);
      })
      .sort((a, b) => {
        const ratioA = a.starsToday / Math.max(a.stars, 1);
        const ratioB = b.starsToday / Math.max(b.stars, 1);
        return ratioB - ratioA;
      })
      .slice(0, 5);

    // HN 旧文重发
    const hnStories = [...(data.hn.top || []), ...(data.hn.best || [])];
    const oldRepost = hnStories.filter((s) => {
      const title = (s.title || "");
      // 标题里有年份标记的是旧文
      const yearMatch = title.match(/\((\d{4})\)/);
      if (yearMatch) {
        const year = parseInt(yearMatch[1]);
        return year < 2025;
      }
      return false;
    }).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 3);

    let answerMd = "";

    if (revived.length > 0) {
      answerMd += "**本周「复活」或异常增长的项目：**\n\n";
      for (const repo of revived) {
        const ratio = ((repo.starsToday / Math.max(repo.stars, 1)) * 100).toFixed(0);
        answerMd += `**${repo.name}**（总 ${repo.stars.toLocaleString()} stars，本周 +${repo.starsToday.toLocaleString()}，增长率 ${ratio}%）\n`;
        answerMd += `${repo.description || ""}\n\n`;
      }
    } else {
      answerMd += "本周 GitHub Trending 没有发现明显的老项目复活信号。\n\n";
    }

    if (oldRepost.length > 0) {
      answerMd += "**HN 上的「旧文重发」现象：**\n\n";
      for (const story of oldRepost) {
        answerMd += `- ${story.title}（${story.score} 分）\n`;
      }
      answerMd += "\n旧文重发获得高分说明主题在当前语境下重新获得了共鸣。\n";
    }

    const takeawayMd = revived.length > 0
      ? `「旧项目改名 + 重新定位」是一个有效的增长策略。如果你有一个停滞的开源项目，考虑 rebrand + 重新定位到当前热门叙事上。`
      : "本周没有明显的项目复活信号。";

    return { answerMd, takeawayMd };
  },
};
