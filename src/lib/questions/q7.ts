import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q7: HuggingFace 上这周最热的模型是什么？适合做什么消费级产品？
 * Now uses real HuggingFace data, with GitHub/HN as supplementary.
 */
export const q7Solver: QuestionSolver = {
  key: "q7",
  section: "tech",
  title: "HuggingFace 上这周最热的模型是什么？它最适合用来做什么类型的消费级产品？",
  primarySources: ["huggingface", "github_trending", "hn_top"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const models = data.huggingface?.models || [];
    const ghRepos = [...(data.github.weekly || []), ...(data.github.daily || [])];
    const hnStories = [...(data.hn.top || []), ...(data.hn.best || [])];

    let answerMd = "";

    if (models.length > 0) {
      // Sort by likes as a proxy for trending
      const topModels = [...models]
        .sort((a, b) => b.likes - a.likes)
        .slice(0, 10);

      answerMd += "**HuggingFace 本周热门模型：**\n\n";

      for (const m of topModels) {
        const dlStr = m.downloads >= 1_000_000
          ? `${(m.downloads / 1_000_000).toFixed(1)}M`
          : m.downloads >= 1_000
            ? `${(m.downloads / 1_000).toFixed(0)}K`
            : String(m.downloads);
        answerMd += `**${m.modelId}**（${dlStr} 下载，${m.likes} likes）\n`;
        answerMd += `- 类型：${m.pipelineTag || "未知"}\n`;
        answerMd += `- 标签：${m.tags.slice(0, 5).join(", ") || "无"}\n\n`;
      }

      // Group by pipeline tag
      const tagCounts: Record<string, number> = {};
      for (const m of models) {
        if (m.pipelineTag) {
          tagCounts[m.pipelineTag] = (tagCounts[m.pipelineTag] || 0) + 1;
        }
      }
      const topTags = Object.entries(tagCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      if (topTags.length > 0) {
        answerMd += "**热门模型类型分布：**\n\n";
        for (const [tag, count] of topTags) {
          answerMd += `- ${tag}: ${count} 个模型\n`;
        }
      }
    } else {
      answerMd += "**HuggingFace 数据暂不可用** — 从 GitHub/HN 间接推断：\n\n";
    }

    // Supplement with GitHub AI repos
    const modelKeywords = [
      "model", "llm", "transformer", "diffusion", "vision", "speech",
      "embedding", "fine-tune", "inference", "quantiz", "whisper",
    ];

    const aiRepos = ghRepos.filter((repo) => {
      const text = `${repo.name} ${repo.description || ""}`.toLowerCase();
      return modelKeywords.some((kw) => text.includes(kw));
    }).sort((a, b) => b.starsToday - a.starsToday).slice(0, 3);

    if (aiRepos.length > 0) {
      answerMd += "\n**GitHub 上的 AI 模型项目：**\n\n";
      for (const repo of aiRepos) {
        answerMd += `- ${repo.name}（+${repo.starsToday.toLocaleString()} stars）— ${repo.description || ""}\n`;
      }
    }

    // HN AI model discussions
    const aiStories = hnStories.filter((s) => {
      const title = (s.title || "").toLowerCase();
      return modelKeywords.some((kw) => title.includes(kw));
    }).sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 3);

    if (aiStories.length > 0) {
      answerMd += "\n**HN 上的 AI 模型讨论：**\n\n";
      for (const story of aiStories) {
        answerMd += `- ${story.title}（${story.score} 分）\n`;
      }
    }

    const topModel = models.length > 0
      ? [...models].sort((a, b) => b.likes - a.likes)[0]
      : null;

    const takeawayMd = topModel
      ? `HuggingFace 最热模型：${topModel.modelId}（${topModel.likes} likes）。${topModel.pipelineTag === "text-generation" ? "文本生成类模型热度最高，但图像/语音类模型的消费级产品化空间可能更大。" : `${topModel.pipelineTag} 类模型正在爆发，值得围绕它做垂直应用。`}`
      : "等待 HuggingFace 数据以获取更准确的模型趋势。";

    return { answerMd, takeawayMd };
  },
};
