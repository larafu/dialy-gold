import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q4: 今天 HN 上讨论最激烈的「吐槽现有工具」的帖子是什么？
 */
export const q4Solver: QuestionSolver = {
  key: "q4",
  section: "discovery",
  title:
    "今天 HN 上讨论最激烈的「吐槽现有工具」的帖子是什么？大家在抱怨什么？",
  primarySources: ["hn_top", "hn_comments", "hn_best", "reddit"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.best || []),
    ];

    if (allStories.length === 0) {
      return {
        answerMd: "本期无法回答 — HN 数据不可用。",
        takeawayMd: "数据缺失，无法生成洞察。",
      };
    }

    // Heuristic: high comment count relative to score = controversy
    // Also look for complaint-related keywords
    const complaintKeywords = [
      "dark pattern",
      "worst",
      "broken",
      "hate",
      "annoying",
      "frustrating",
      "terrible",
      "awful",
      "sucks",
      "dead",
      "killed",
      "replace",
      "switch",
      "migrate",
      "leave",
      "quit",
      "reallocat",
      "billing",
      "expensive",
      "overpriced",
    ];

    // Deduplicate by id
    const uniqueMap = new Map(allStories.map((s) => [s.id, s]));
    const unique = Array.from(uniqueMap.values());

    // Score each story for "complaint-ness"
    const scored = unique.map((story) => {
      const title = (story.title || "").toLowerCase();
      const commentRatio =
        (story.descendants || 0) / Math.max(story.score || 1, 1);
      const keywordHits = complaintKeywords.filter((kw) =>
        title.includes(kw)
      ).length;
      const controversyScore =
        commentRatio * 10 + keywordHits * 20 + (story.descendants || 0) * 0.1;
      return { story, controversyScore };
    });

    const topControversial = scored
      .sort((a, b) => b.controversyScore - a.controversyScore)
      .slice(0, 5);

    let answerMd = "今天 HN 上讨论最激烈的工具吐槽：\n\n";

    for (const { story } of topControversial) {
      const hnLink = `https://news.ycombinator.com/item?id=${story.id}`;
      answerMd += `**[${story.title}](${story.url || hnLink})**（${story.score || 0} 分，${
        story.descendants || 0
      } 评论）[HN讨论](${hnLink})\n\n`;
    }

    // Add comment snippets if available
    const commentData = data.hn.comments;
    if (commentData && commentData.length > 0) {
      answerMd += "\n**评论区热议节选：**\n\n";
      const controversialIds = topControversial.map(t => t.story.id);
      // Prioritize comments from controversial stories
      const sortedComments = [...commentData].sort((a, b) => {
        const aIdx = controversialIds.indexOf(a.storyId);
        const bIdx = controversialIds.indexOf(b.storyId);
        return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
      });
      for (const { storyId, comments } of sortedComments.slice(0, 5)) {
        const story = unique.find((s) => s.id === storyId);
        if (story && comments.length > 0) {
          for (const comment of comments.slice(0, 3)) {
            const text = (comment.text || "")
              .replace(/<[^>]+>/g, "")
              .trim()
              .slice(0, 500);
            if (text.length > 30) {
              answerMd += `- @${comment.by}: "${text}"\n  (回复: [${story.title}](https://news.ycombinator.com/item?id=${storyId}))\n`;
            }
          }
        }
      }
    }

    // Reddit complaints
    const redditPosts = data.reddit?.posts || [];
    const redditComplaints = redditPosts
      .filter((p) => {
        const text = `${p.title} ${p.selftext}`.toLowerCase();
        return complaintKeywords.some((kw) => text.includes(kw));
      })
      .sort((a, b) => b.numComments - a.numComments)
      .slice(0, 5);

    if (redditComplaints.length > 0) {
      answerMd += "\n**Reddit 上的工具吐槽：**\n\n";
      for (const post of redditComplaints) {
        answerMd += `- r/${post.subreddit}: **[${post.title}](${post.url})**（${post.score} 分，${post.numComments} 评论）\n`;
        if (post.selftext.length > 50) {
          answerMd += `  > "${post.selftext.slice(0, 300)}"\n`;
        }
      }
    }

    const top = topControversial[0]?.story;
    const takeawayMd = top
      ? `最激烈的讨论围绕「${top.title}」（${top.descendants} 评论）。高评论/分数比意味着强烈的社区情绪，通常对应着明确的产品机会。`
      : "今天 HN 上缺少明显的工具吐槽帖。";

    return { answerMd, takeawayMd };
  },
};
