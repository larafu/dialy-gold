import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q8: 今天有没有新的开源 AI 模型跑分超过了闭源模型？
 * 看护城河是否变薄，对独立开发者成本的影响。
 */
export const q8Solver: QuestionSolver = {
  key: "q8",
  section: "tech",
  title: "今天有没有新的开源 AI 模型跑分超过了闭源模型？对独立开发者的成本意味着什么？",
  primarySources: ["hn_top", "hn_best", "github_trending", "huggingface"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.best || []),
    ];

    const benchmarkKeywords = [
      "benchmark", "beats", "surpass", "outperform", "state of the art",
      "sota", "open source", "open-source", "vs gpt", "vs claude",
      "vs gemini", "leaderboard", "arena", "eval",
    ];

    const openSourceKeywords = [
      "open source", "open-source", "llama", "mistral", "qwen", "deepseek",
      "phi", "gemma", "nous", "yi", "command-r",
    ];

    const uniqueMap = new Map(allStories.map((s) => [s.id, s]));
    const unique = Array.from(uniqueMap.values());

    const benchmarkStories = unique
      .filter((s) => {
        const title = (s.title || "").toLowerCase();
        return benchmarkKeywords.some((kw) => title.includes(kw)) &&
          openSourceKeywords.some((kw) => title.includes(kw));
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0));

    // Also check GitHub for open-source AI frameworks
    const ghRepos = [...(data.github.weekly || []), ...(data.github.daily || [])];
    const aiFrameworks = ghRepos.filter((r) => {
      const text = `${r.name} ${r.description || ""}`.toLowerCase();
      return openSourceKeywords.some((kw) => text.includes(kw));
    }).sort((a, b) => b.starsToday - a.starsToday).slice(0, 3);

    let answerMd = "";

    if (benchmarkStories.length > 0) {
      answerMd += "今天的开源 vs 闭源 AI 动态：\n\n";
      for (const story of benchmarkStories.slice(0, 5)) {
        answerMd += `**${story.title}**（${story.score} 分，${story.descendants || 0} 评论）\n\n`;
      }
    } else {
      answerMd += "今天没有直接的「开源超越闭源」跑分新闻上 HN 首页。\n\n";
    }

    if (aiFrameworks.length > 0) {
      answerMd += "**GitHub 上增长中的开源 AI 项目：**\n\n";
      for (const repo of aiFrameworks) {
        answerMd += `- ${repo.name}（+${repo.starsToday.toLocaleString()} stars）— ${repo.description || ""}\n`;
      }
      answerMd += "\n";
    }

    // HuggingFace open-source models signal
    const hfModels = data.huggingface?.models || [];
    const openSourceModels = hfModels.filter((m) =>
      openSourceKeywords.some((kw) =>
        m.modelId.toLowerCase().includes(kw) ||
        m.tags.some((t) => t.toLowerCase().includes(kw))
      )
    ).sort((a, b) => b.likes - a.likes).slice(0, 5);

    if (openSourceModels.length > 0) {
      answerMd += "**HuggingFace 上热门的开源模型：**\n\n";
      for (const m of openSourceModels) {
        const dlStr = m.downloads >= 1_000_000
          ? `${(m.downloads / 1_000_000).toFixed(1)}M`
          : `${(m.downloads / 1_000).toFixed(0)}K`;
        answerMd += `- ${m.modelId}（${dlStr} 下载，${m.likes} likes，${m.pipelineTag || "N/A"}）\n`;
      }
      answerMd += "\n";
    }

    // Broader signal: any AI cost-related discussions
    const costStories = unique
      .filter((s) => {
        const title = (s.title || "").toLowerCase();
        return (title.includes("cost") || title.includes("pricing") || title.includes("expensive") || title.includes("free")) &&
          (title.includes("ai") || title.includes("llm") || title.includes("gpt") || title.includes("claude"));
      })
      .slice(0, 3);

    if (costStories.length > 0) {
      answerMd += "**AI 成本相关讨论：**\n\n";
      for (const s of costStories) {
        answerMd += `- ${s.title}（${s.score} 分）\n`;
      }
    }

    const takeawayMd = benchmarkStories.length > 0
      ? "开源模型正在逼近闭源。独立开发者应关注的不是单一跑分，而是整个开源 AI stack 的成熟度——它可能已经足够好了。"
      : "虽然没有直接的跑分突破新闻，但开源 AI 生态的持续增长说明闭源的护城河在缩小。关注成本而非性能。";

    return { answerMd, takeawayMd };
  },
};
