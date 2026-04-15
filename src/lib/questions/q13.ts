import { QuestionSolver, QuestionResult } from "./base";
import { CollectedData } from "@/lib/collectors";

/**
 * Q13: 本周出现频率最高的技术关键词是什么？
 */
export const q13Solver: QuestionSolver = {
  key: "q13",
  section: "trends",
  title:
    "本周出现频率最高的技术关键词是什么？和上周相比有什么变化？",
  primarySources: ["hn_top", "github_trending", "producthunt", "reddit", "v2ex"],

  async solve(data: CollectedData): Promise<QuestionResult> {
    // Aggregate all text for keyword extraction
    const allTexts: string[] = [];

    // HN titles
    for (const story of [
      ...(data.hn.top || []),
      ...(data.hn.show || []),
      ...(data.hn.ask || []),
      ...(data.hn.best || []),
    ]) {
      if (story.title) allTexts.push(story.title);
    }

    // GitHub descriptions
    for (const repo of [
      ...(data.github.weekly || []),
      ...(data.github.daily || []),
    ]) {
      if (repo.description) allTexts.push(repo.description);
      if (repo.name) allTexts.push(repo.name.replace("/", " "));
    }

    // PH taglines
    for (const post of data.producthunt.posts || []) {
      if (post.name) allTexts.push(post.name);
      if (post.tagline) allTexts.push(post.tagline);
      for (const topic of post.topics || []) {
        allTexts.push(topic);
      }
    }

    // Reddit titles + selftext
    for (const post of data.reddit?.posts || []) {
      if (post.title) allTexts.push(post.title);
      if (post.selftext) allTexts.push(post.selftext);
    }

    // V2EX titles + content
    for (const topic of data.v2ex?.topics || []) {
      if (topic.title) allTexts.push(topic.title);
      if (topic.content) allTexts.push(topic.content);
    }

    // Extract keywords
    const combined = allTexts.join(" ").toLowerCase();
    const techKeywords = [
      "ai", "llm", "agent", "claude", "gpt", "openai", "anthropic",
      "coding", "vibe coding", "open source", "typescript", "python",
      "rust", "go", "react", "next.js", "svelte", "vue",
      "docker", "kubernetes", "serverless", "edge", "wasm",
      "blockchain", "crypto", "web3",
      "privacy", "security", "encryption",
      "saas", "api", "sdk", "cli",
      "microsoft", "google", "apple", "meta",
      "indie", "solo", "founder", "startup",
      "devtools", "developer", "code",
    ];

    const counts: Record<string, number> = {};
    for (const kw of techKeywords) {
      const regex = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
      const matches = combined.match(regex);
      if (matches && matches.length > 0) {
        counts[kw] = matches.length;
      }
    }

    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);

    let answerMd = "基于所有数据源的关键词频率分析：\n\n";
    answerMd += "**Top 高频关键词：**\n\n";

    sorted.forEach(([kw, count], i) => {
      answerMd += `${i + 1}. **${kw}** — 出现 ${count} 次\n`;
    });

    answerMd += "\n（注：上周对比数据尚未接入，将在后续版本中添加。）";

    const takeawayMd =
      sorted.length > 0
        ? `本周最高频关键词是「${sorted[0][0]}」（${sorted[0][1]} 次）。高频词的变化反映了开发者社区关注焦点的迁移。`
        : "数据不足，无法提取关键词趋势。";

    return { answerMd, takeawayMd };
  },
};
