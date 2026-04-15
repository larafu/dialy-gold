import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q18: 今天有没有适合做「周末项目」验证的 idea？
 */
export const q18Solver: QuestionSolver = {
  key: "q18",
  section: "action",
  title: "今天有没有适合做一个「周末项目」验证的 idea？",
  primarySources: ["hn_show", "github_trending", "producthunt", "reddit", "huggingface"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const ideas: { title: string; source: string; reasoning: string }[] = [];

    // Idea 1: From Show HN - find simple but popular concepts
    const showStories = [...(data.hn.show || [])].sort(
      (a, b) => (b.score || 0) - (a.score || 0)
    );
    if (showStories.length > 0) {
      const top = showStories[0];
      ideas.push({
        title: `类似「${top.title}」的变体`,
        source: `Show HN（${top.score} 分，${top.descendants || 0} 评论）`,
        reasoning: `高分 Show HN 项目说明需求已被验证。做一个面向不同市场或不同功能角度的变体。`,
      });
    }

    // Idea 2: From GitHub trending - plugin/extension for hot projects
    const ghTop = [...(data.github.weekly || [])].sort(
      (a, b) => b.starsToday - a.starsToday
    );
    if (ghTop.length > 0) {
      const top = ghTop[0];
      ideas.push({
        title: `${top.name} 的增强插件/工具`,
        source: `GitHub Trending（周增 ${top.starsToday} stars）`,
        reasoning: `快速增长的开源项目 = 大量用户基础。为它做一个小工具（dashboard、CLI helper、VS Code extension）能快速获取用户。`,
      });
    }

    // Idea 3: From PH - simplified/cheaper alternative
    const phTop = [...(data.producthunt.posts || [])].sort(
      (a, b) => b.votesCount - a.votesCount
    );
    if (phTop.length > 0 && phTop[0].votesCount > 0) {
      const top = phTop[0];
      ideas.push({
        title: `${top.name} 的开源/免费替代品`,
        source: `Product Hunt（${top.votesCount} 票）`,
        reasoning: `PH 高票产品说明市场需求存在。做一个开源替代品，用免费策略获取早期用户。`,
      });
    }

    // Idea 4: From Reddit - validated pain points
    const redditTop = [...(data.reddit?.posts || [])]
      .filter((p) => p.numComments > 10)
      .sort((a, b) => b.score - a.score);
    if (redditTop.length > 0) {
      const top = redditTop[0];
      ideas.push({
        title: `解决 r/${top.subreddit} 中讨论的痛点`,
        source: `Reddit r/${top.subreddit}（${top.score} 分，${top.numComments} 评论）`,
        reasoning: `「${top.title}」— Reddit 上高讨论量的帖子说明这个痛点有共鸣。围绕这个痛点做一个小工具。`,
      });
    }

    // Idea 5: From HuggingFace - wrap a model in a product
    const hfModels = [...(data.huggingface?.models || [])]
      .sort((a, b) => b.likes - a.likes);
    if (hfModels.length > 0) {
      const top = hfModels[0];
      ideas.push({
        title: `基于 ${top.modelId} 做一个垂直应用`,
        source: `HuggingFace（${top.likes} likes，${top.pipelineTag || "N/A"}）`,
        reasoning: `热门模型 + 垂直场景 = 产品机会。把 ${top.pipelineTag || "AI"} 能力封装成非技术用户也能用的工具。`,
      });
    }

    let answerMd = "";

    if (ideas.length === 0) {
      answerMd = "数据不足，无法生成具体的周末项目 idea。建议浏览今天的数据源寻找灵感。";
    } else {
      ideas.forEach((idea, i) => {
        answerMd += `**Idea ${i + 1}: ${idea.title}**\n`;
        answerMd += `灵感来源：${idea.source}\n`;
        answerMd += `${idea.reasoning}\n\n`;
      });

      answerMd += `**验证方法：**\n`;
      answerMd += `1. 周六上午：做一个最小 MVP（landing page + 核心功能）\n`;
      answerMd += `2. 周六下午：发到 Show HN / Product Hunt / Twitter\n`;
      answerMd += `3. 周日：根据反馈决定是否继续\n`;
    }

    const takeawayMd =
      ideas.length > 0
        ? `开发成本最低的是 Idea 1。周六做 MVP，周日发 Show HN。关键不是完美，而是速度。`
        : "建议先浏览今天的 HN 和 GitHub Trending 寻找灵感。";

    return { answerMd, takeawayMd };
  },
};
