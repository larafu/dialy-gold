import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q1: 今天 Show HN 上有没有 solo founder 做的产品进了首页？
 */
export const q1Solver: QuestionSolver = {
  key: "q1",
  section: "discovery",
  title:
    "今天 Show HN 上有没有 solo founder 做的产品进了首页？做的什么、解决什么问题？",
  primarySources: ["hn_show", "hn_comments", "producthunt", "taift"],

  async solve(data: CollectedData, sourceAvailability: Record<string, boolean>): Promise<QuestionResult> {
    const showStories = data.hn.show;

    if (!showStories || showStories.length === 0) {
      return {
        answerMd: "本期无法回答 — Show HN 数据不可用。",
        takeawayMd: "数据缺失，无法生成洞察。",
      };
    }

    // Sort by score, take top 5
    const top = [...showStories]
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 5);

    let answerMd = "今天 Show HN 最受关注的项目：\n\n";

    for (const story of top) {
      const hnLink = `https://news.ycombinator.com/item?id=${story.id}`;
      answerMd += `**[${story.title}](${story.url || hnLink})**（${story.score || 0} 分，${
        story.descendants || 0
      } 评论）[HN讨论](${hnLink})`;
      if (story.by) answerMd += ` by @${story.by}`;
      answerMd += "\n\n";

      // Add top comments for this story
      const storyComments = data.hn.comments?.find(c => c.storyId === story.id);
      if (storyComments && storyComments.comments.length > 0) {
        for (const c of storyComments.comments.slice(0, 2)) {
          const text = (c.text || "").replace(/<[^>]+>/g, "").trim().slice(0, 400);
          if (text.length > 30) {
            answerMd += `  > @${c.by}: "${text}"\n\n`;
          }
        }
      }
    }

    // Check for PH overlap
    const phPosts = data.producthunt.posts;
    if (phPosts && phPosts.length > 0) {
      const phNames = phPosts.map((p) => p.name.toLowerCase());
      const overlaps = top.filter((s) =>
        phNames.some(
          (name) =>
            s.title?.toLowerCase().includes(name) ||
            name.includes(s.title?.toLowerCase().split(":")[0].trim() || "xxx")
        )
      );
      if (overlaps.length > 0) {
        answerMd += `\n\n在 Product Hunt 上也出现的项目：${overlaps
          .map((o) => o.title)
          .join("、")}`;
      }
    }

    // Check for TAIFT overlap (AI tools also appearing on Show HN)
    const taiftTools = data.taift?.tools || [];
    if (taiftTools.length > 0) {
      const taiftNames = taiftTools.map((t) => t.name.toLowerCase());
      const aiOverlaps = top.filter((s) =>
        taiftNames.some(
          (name) =>
            s.title?.toLowerCase().includes(name) ||
            name.includes(s.title?.toLowerCase().split(":")[0].trim() || "xxx")
        )
      );
      if (aiOverlaps.length > 0) {
        answerMd += `\n\n在 TAIFT (AI工具榜) 上也出现的项目：${aiOverlaps
          .map((o) => o.title)
          .join("、")}`;
      }
    }

    const takeawayMd =
      top.length > 0
        ? `排名第一的 Show HN 是「${top[0].title}」（${top[0].score} 分）。关注评论区中用户反馈的具体痛点。`
        : "今天 Show HN 缺少突出项目。";

    return { answerMd, takeawayMd };
  },
};
