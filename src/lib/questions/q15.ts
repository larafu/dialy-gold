import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q15: Google Trends 上哪些 AI 相关的搜索词在持续下降？
 * When Trends data available: show declining keywords from interestOverTime.
 * Fallback: infer from HN/GH/PH absent narratives.
 */
export const q15Solver: QuestionSolver = {
  key: "q15",
  section: "trends",
  title: "Google Trends 上哪些 AI 相关的搜索词在持续下降？可能预示什么？",
  primarySources: ["google_trends", "hn_top", "github_trending"],

  async solve(data: CollectedData, sourceAvailability: Record<string, boolean>): Promise<QuestionResult> {
    const hasTrends = sourceAvailability.google_trends;
    const trends = data.googleTrends?.trends || [];

    if (hasTrends && trends.length > 0) {
      // Use actual declining data from Google Trends
      const declining = trends
        .filter((t) => t.category === "declining")
        .sort((a, b) => a.growth - b.growth); // most declined first

      if (declining.length > 0) {
        let answerMd = "**以下 AI 相关搜索词在 Google Trends 上呈下降趋势：**\n\n";

        for (const item of declining) {
          answerMd += `- **${item.query}** — 搜索热度下降 ${Math.abs(item.growth)}%\n`;
        }

        answerMd += "\n这些概念正在退潮，可能意味着：\n";
        answerMd += "- 市场已经成熟，不再是「新鲜事」\n";
        answerMd += "- 被更新的替代方案取代\n";
        answerMd += "- 概念本身过时了\n";

        // Cross-reference with HN to see if still discussed
        const allTitles = [
          ...(data.hn.top || []),
          ...(data.hn.show || []),
          ...(data.hn.ask || []),
          ...(data.hn.best || []),
        ].map((s) => (s.title || "").toLowerCase());
        const allText = allTitles.join(" ");

        const stillDiscussed = declining.filter((d) =>
          allText.includes(d.query.toLowerCase().split(" ")[0])
        );
        const fullyDead = declining.filter(
          (d) => !allText.includes(d.query.toLowerCase().split(" ")[0])
        );

        if (fullyDead.length > 0) {
          answerMd += `\n**完全消失** — 今天 HN 上也没人提：${fullyDead.map((d) => d.query).join("、")}\n`;
        }
        if (stillDiscussed.length > 0) {
          answerMd += `\n**搜索下降但仍有讨论** — HN 还在聊：${stillDiscussed.map((d) => d.query).join("、")}\n`;
        }

        const worst = declining[0];
        const takeawayMd = `「${worst.query}」搜索热度下降 ${Math.abs(worst.growth)}%。如果你在做相关课程、工具或内容——需要重新评估方向，或者找到差异化角度。`;

        return { answerMd, takeawayMd };
      }

      // Trends available but no declining found
      return {
        answerMd: "Google Trends 数据已接入。本期检测范围内，AI 相关搜索词暂未出现显著下降。整体热度仍在。",
        takeawayMd: "AI 热度未退。但别放松——持续观察是否出现拐点。",
      };
    }

    // Fallback: infer from HN/GH/PH absent narratives
    const allTitles = [
      ...(data.hn.top || []),
      ...(data.hn.show || []),
      ...(data.hn.ask || []),
      ...(data.hn.best || []),
    ].map((s) => (s.title || "").toLowerCase());

    const ghDescs = [...(data.github.weekly || []), ...(data.github.daily || [])]
      .map((r) => `${r.name} ${r.description || ""}`.toLowerCase());

    const allText = [...allTitles, ...ghDescs].join(" ");

    const decliningConcepts = [
      { term: "prompt engineering", display: "Prompt Engineering" },
      { term: "chatgpt plugin", display: "ChatGPT Plugins" },
      { term: "langchain", display: "LangChain" },
      { term: "vector database", display: "Vector Database (独立品类)" },
      { term: "web3", display: "Web3" },
      { term: "metaverse", display: "Metaverse" },
      { term: "nft", display: "NFT" },
      { term: "no-code", display: "No-Code (独立品类)" },
      { term: "stable diffusion", display: "Stable Diffusion (开源图像生成)" },
    ];

    const present: string[] = [];
    const absent: string[] = [];

    for (const concept of decliningConcepts) {
      if (allText.includes(concept.term)) {
        present.push(concept.display);
      } else {
        absent.push(concept.display);
      }
    }

    let answerMd = "**本期无法直接回答** — Google Trends 暂不可用（网络问题）。\n\n";
    answerMd += "但从 HN/GitHub/PH 讨论间接推断：\n\n";

    if (absent.length > 0) {
      answerMd += "**今天所有数据源中完全未出现的概念（可能在退潮）：**\n\n";
      for (const a of absent) {
        answerMd += `- ${a}\n`;
      }
    }

    if (present.length > 0) {
      answerMd += "\n**仍有热度的概念：**\n\n";
      for (const p of present) {
        answerMd += `- ${p}\n`;
      }
    }

    const fatigue = allTitles.filter((t) =>
      t.includes("not ai") || t.includes("without ai") || t.includes("ai fatigue") ||
      t.includes("tired of ai") || t.includes("not everything needs")
    );

    if (fatigue.length > 0) {
      answerMd += `\n**AI 疲劳信号：** 发现 ${fatigue.length} 个与 AI 疲劳相关的讨论\n`;
    }

    const takeawayMd = absent.length > 0
      ? `「${absent[0]}」可能正在退潮——今天没有任何数据源提到它。如果你在做相关课程或工具，可能需要重新定位。`
      : "需要 Google Trends 数据来准确判断退潮趋势。配置代理（HTTPS_PROXY）可以接入。";

    return { answerMd, takeawayMd };
  },
};
