import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q12: 今天 HN 首页上有没有 "XX is dead" / "Why I switched from XX" 类型的文章？
 * 抓迁移潮。
 */
export const q12Solver: QuestionSolver = {
  key: "q12",
  section: "competitive",
  title: '今天 HN 首页上有没有 "XX is dead" 或 "Why I switched from XX" 类型的文章？用户在迁移到哪里？',
  primarySources: ["hn_top", "hn_best", "hn_comments"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.best || []),
    ];

    const migrationKeywords = [
      "switched from", "switching from", "moving from", "moved from",
      "leaving", "left", "quit", "quitting",
      "is dead", "is dying", "why i left", "why i quit",
      "replaced", "replacing", "migrat", "ditch",
      "goodbye", "farewell", "rip ",
      "alternative to", "instead of",
    ];

    const uniqueMap = new Map(allStories.map((s) => [s.id, s]));
    const unique = Array.from(uniqueMap.values());

    const migrationStories = unique
      .filter((s) => {
        const title = (s.title || "").toLowerCase();
        return migrationKeywords.some((kw) => title.includes(kw));
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 8);

    if (migrationStories.length === 0) {
      return {
        answerMd: "今天 HN 上没有发现明显的「迁移」或「XX is dead」类讨论。",
        takeawayMd: "今天平台迁移风险较低。但持续关注这类信号有助于发现替代品机会。",
      };
    }

    let answerMd = "**明确的迁移信号：**\n\n";

    for (const story of migrationStories) {
      answerMd += `**${story.title}**（${story.score || 0} 分，${story.descendants || 0} 评论）\n\n`;
    }

    // Check comments for migration targets
    const commentData = data.hn.comments || [];
    const storyIds = new Set(migrationStories.map((s) => s.id));
    const relevantComments = commentData.filter((c) => storyIds.has(c.storyId));

    if (relevantComments.length > 0) {
      answerMd += "\n**评论中讨论的迁移目标：**\n\n";
      for (const { storyId, comments } of relevantComments) {
        const story = migrationStories.find((s) => s.id === storyId);
        if (story && comments.length > 0) {
          for (const comment of comments.slice(0, 2)) {
            const text = (comment.text || "").replace(/<[^>]+>/g, "").slice(0, 200);
            if (text.length > 20) {
              answerMd += `- [${(story.title || "").slice(0, 40)}] @${comment.by}: "${text}..."\n`;
            }
          }
        }
      }
    }

    const top = migrationStories[0];
    const takeawayMd = `「${top.title}」引发了最大规模的迁移讨论（${top.descendants || 0} 评论）。每次大规模迁移都是独立开发者建设替代方案的窗口期。关注用户迁移的目标平台——如果目标平台的工具生态还不成熟，那就是你的机会。`;

    return { answerMd, takeawayMd };
  },
};
