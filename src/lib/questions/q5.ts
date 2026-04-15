import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q5: 今天有没有大公司宣布关闭或降级某个产品/API？
 * 找平台变化带来的窗口期。
 */
export const q5Solver: QuestionSolver = {
  key: "q5",
  section: "tech",
  title: "今天有没有大公司宣布关闭或降级某个产品/API？受影响的用户在讨论什么替代方案？",
  primarySources: ["hn_top", "hn_best", "hn_comments", "taift"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.best || []),
    ];

    if (allStories.length === 0) {
      return {
        answerMd: "本期无法回答 — HN 数据不可用。",
        takeawayMd: "数据缺失。",
      };
    }

    const shutdownKeywords = [
      "shut down", "shutdown", "discontinue", "deprecate", "deprecated",
      "end of life", "eol", "sunset", "sunsetting", "kills", "killed",
      "removes", "removed", "terminat", "halting", "closing", "closed",
      "drops support", "breaking change", "disable", "disabled",
    ];

    const bigCompanies = [
      "google", "microsoft", "apple", "meta", "facebook", "amazon", "aws",
      "twitter", "x.com", "openai", "anthropic", "stripe", "cloudflare",
      "vercel", "github", "gitlab", "heroku", "docker",
    ];

    const uniqueMap = new Map(allStories.map((s) => [s.id, s]));
    const unique = Array.from(uniqueMap.values());

    const relevant = unique
      .filter((s) => {
        const title = (s.title || "").toLowerCase();
        const hasShutdownWord = shutdownKeywords.some((kw) => title.includes(kw));
        const hasBigCompany = bigCompanies.some((co) => title.includes(co));
        return hasShutdownWord || (hasBigCompany && (s.descendants || 0) > 50);
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 5);

    if (relevant.length === 0) {
      return {
        answerMd: "今天没有发现明显的大公司产品关闭或降级事件。",
        takeawayMd: "今天平台风险较低。但日常仍应减少对单一平台的依赖。",
      };
    }

    let answerMd = "今天的产品关闭/降级事件：\n\n";

    for (const story of relevant) {
      answerMd += `**${story.title}**（${story.score || 0} 分，${story.descendants || 0} 评论）\n\n`;
    }

    // 检查评论中的替代方案讨论
    const commentData = data.hn.comments || [];
    const relevantIds = new Set(relevant.map((s) => s.id));
    const relevantComments = commentData.filter((c) => relevantIds.has(c.storyId));

    if (relevantComments.length > 0) {
      answerMd += "\n**用户讨论的替代方案：**\n\n";
      for (const { storyId, comments } of relevantComments) {
        const story = relevant.find((s) => s.id === storyId);
        for (const comment of comments.slice(0, 3)) {
          const text = (comment.text || "").replace(/<[^>]+>/g, "").slice(0, 200);
          if (text.length > 20) {
            answerMd += `- @${comment.by}: "${text}..."\n`;
          }
        }
      }
    }

    const top = relevant[0];
    const takeawayMd = `「${top.title}」是今天最大的平台变化事件。平台降级 = 替代方案窗口期。关注评论区中用户正在迁移到哪些工具。`;

    return { answerMd, takeawayMd };
  },
};
