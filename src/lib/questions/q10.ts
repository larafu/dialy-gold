import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q10: 这周有没有独立开发者公开分享了自己的营收数据？
 * 不只看 revenue，成本迁移也算强信号。
 */
export const q10Solver: QuestionSolver = {
  key: "q10",
  section: "competitive",
  title: "这周有没有独立开发者公开分享了自己的营收数据？有什么值得学习的模式？",
  primarySources: ["hn_top", "hn_ask", "producthunt", "toolify", "reddit"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.ask || []),
      ...(data.hn.best || []),
    ];

    const revenueKeywords = [
      "revenue", "mrr", "arr", "income", "earning", "profit",
      "monetiz", "pricing", "$", "paid", "subscriber",
      "indie", "solo", "bootstrap", "side project",
      "cost", "spend", "budget", "billing", "reallocat",
      "marketing", "growth", "launch",
    ];

    const uniqueMap = new Map(allStories.map((s) => [s.id, s]));
    const unique = Array.from(uniqueMap.values());

    const relevant = unique
      .filter((s) => {
        const title = (s.title || "").toLowerCase();
        return revenueKeywords.some((kw) => title.includes(kw));
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 8);

    // Also check Ask HN for founder questions
    const askStories = (data.hn.ask || []).filter((s) => {
      const title = (s.title || "").toLowerCase();
      return title.includes("solo") || title.includes("indie") ||
        title.includes("founder") || title.includes("marketing") ||
        title.includes("revenue") || title.includes("how do you");
    }).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 3);

    let answerMd = "";

    if (relevant.length === 0 && askStories.length === 0) {
      answerMd = "本周 HN 上没有发现明显的独立开发者营收分享帖子。\n";
    } else {
      if (relevant.length > 0) {
        answerMd += "**营收/成本相关讨论：**\n\n";
        for (const story of relevant) {
          answerMd += `**${story.title}**（${story.score || 0} 分，${story.descendants || 0} 评论）\n\n`;
        }
      }

      if (askStories.length > 0) {
        answerMd += "\n**Ask HN 中的 founder 讨论：**\n\n";
        for (const story of askStories) {
          answerMd += `- ${story.title}（${story.score || 0} 分，${story.descendants || 0} 评论）\n`;
        }
      }
    }

    // PH trends as indirect signal
    const phPosts = data.producthunt.posts || [];
    const indieProducts = phPosts.filter((p) => {
      const text = `${p.name} ${p.tagline}`.toLowerCase();
      return text.includes("indie") || text.includes("solo") ||
        text.includes("bootstrap") || text.includes("side project");
    });

    if (indieProducts.length > 0) {
      answerMd += "\n**Product Hunt 上的独立开发者产品：**\n\n";
      for (const p of indieProducts.slice(0, 3)) {
        answerMd += `- ${p.name}（${p.votesCount} 票）— ${p.tagline}\n`;
      }
    }

    // Reddit indie hacker revenue discussions
    const redditPosts = data.reddit?.posts || [];
    const redditRevenue = redditPosts
      .filter((p) => {
        const text = `${p.title} ${p.selftext}`.toLowerCase();
        return revenueKeywords.some((kw) => text.includes(kw));
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    if (redditRevenue.length > 0) {
      answerMd += "\n**Reddit 上的独立开发者营收讨论：**\n\n";
      for (const post of redditRevenue) {
        answerMd += `- r/${post.subreddit}: **${post.title}**（${post.score} 分，${post.numComments} 评论）\n`;
      }
    }

    const takeawayMd = (relevant.length > 0 || redditRevenue.length > 0)
      ? `成本和支出数据也是一种「反向营收信号」。关注 HN 和 Reddit 上的工具迁移讨论——迁移动机 = 用户痛点 = 产品机会。`
      : "本周缺少直接的营收分享数据。建议关注 Ask HN 和 r/indiehackers 中的 founder 讨论帖。";

    return { answerMd, takeawayMd };
  },
};
