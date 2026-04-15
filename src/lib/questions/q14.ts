import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q14: 最近 VC 和 YC 在密集讨论什么主题？
 * 资本叙事 → 独立开发者可切入的小角度。
 */
export const q14Solver: QuestionSolver = {
  key: "q14",
  section: "trends",
  title: "最近 VC 和 YC 在密集讨论什么主题？有没有适合独立开发者切入的小角度？",
  primarySources: ["hn_top", "hn_show", "producthunt"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.show || []),
      ...(data.hn.best || []),
    ];

    // Find YC/VC related stories
    const ycKeywords = [
      "yc", "y combinator", "launch hn", "vc", "venture",
      "series a", "series b", "seed", "funding", "raised",
      "backed", "accelerator", "incubator",
    ];

    const uniqueMap = new Map(allStories.map((s) => [s.id, s]));
    const unique = Array.from(uniqueMap.values());

    const ycStories = unique
      .filter((s) => {
        const title = (s.title || "").toLowerCase();
        return ycKeywords.some((kw) => title.includes(kw));
      })
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 5);

    // PH VC-backed products
    const phPosts = data.producthunt.posts || [];
    const highVotePH = phPosts
      .filter((p) => p.votesCount > 100)
      .sort((a, b) => b.votesCount - a.votesCount)
      .slice(0, 5);

    let answerMd = "";

    if (ycStories.length > 0) {
      answerMd += "**HN 上的 YC/VC 相关讨论：**\n\n";
      for (const story of ycStories) {
        answerMd += `**${story.title}**（${story.score || 0} 分，${story.descendants || 0} 评论）\n\n`;
      }
    }

    if (highVotePH.length > 0) {
      answerMd += "**Product Hunt 高票产品趋势：**\n\n";
      for (const post of highVotePH) {
        answerMd += `- **${post.name}**（${post.votesCount} 票）— ${post.tagline}\n`;
      }
      answerMd += "\n";
    }

    // 推断大叙事和小切入角度
    const narratives: string[] = [];
    const allTitles = unique.map((s) => (s.title || "").toLowerCase()).join(" ");

    if (allTitles.includes("agent")) narratives.push("AI Agent 基础设施");
    if (allTitles.includes("devtool") || allTitles.includes("developer tool")) narratives.push("开发者工具");
    if (allTitles.includes("open source")) narratives.push("开源商业化");
    if (allTitles.includes("security") || allTitles.includes("privacy")) narratives.push("安全/隐私");

    if (narratives.length > 0) {
      answerMd += `\n**当前资本热门叙事：** ${narratives.join("、")}\n\n`;
      answerMd += "**独立开发者可以切入的小角度：**\n\n";
      answerMd += "不要做完整平台，做一个「器官」就够了。例如：\n";
      answerMd += "- Agent 的某一个基础设施（email、calendar、payment）\n";
      answerMd += "- 开发者工具的某一个子功能（incident classifier、log parser）\n";
      answerMd += "- 某个大产品的免费/简化替代品\n";
    }

    if (ycStories.length === 0 && highVotePH.length === 0) {
      answerMd = "今天没有发现明显的 YC/VC 叙事信号。建议关注 Launch HN 和 Product Hunt 上的高票产品。";
    }

    const takeawayMd = narratives.length > 0
      ? `当前 VC 最热的叙事是「${narratives[0]}」。你不需要做完整的平台——只做其中一个「器官」就够了。`
      : "今天缺少明显的 VC/YC 信号。关注 Launch HN 中带 (YC Fxx) 标记的项目。";

    return { answerMd, takeawayMd };
  },
};
