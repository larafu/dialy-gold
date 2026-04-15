import { CollectedData } from "@/lib/collectors";
import { QuestionData, SectionKey, SignalScore } from "@/lib/types";
import { computeSignal, getSourceLabels } from "@/lib/signals";
import { enhanceWithLLM } from "@/lib/llm";

export interface QuestionSolver {
  key: string;
  section: SectionKey;
  title: string;
  primarySources: string[];
  solve(
    data: CollectedData,
    sourceAvailability: Record<string, boolean>
  ): Promise<QuestionResult>;
}

export interface QuestionResult {
  answerMd: string;
  takeawayMd: string;
}

/**
 * Build a context block with user quotes, cross-source signals, and URLs.
 * This gets appended to every solver's raw output before LLM enhancement,
 * so the LLM can quote real users and include links.
 */
function buildContextBlock(data: CollectedData, primarySources: string[]): string {
  const parts: string[] = [];

  // 1. HN user comment quotes
  if (primarySources.some(s => s.startsWith("hn"))) {
    const comments = data.hn.comments || [];
    const allStories = [
      ...(data.hn.top || []),
      ...(data.hn.show || []),
      ...(data.hn.best || []),
    ];
    const quotes: string[] = [];
    for (const { storyId, comments: storyComments } of comments.slice(0, 8)) {
      const story = allStories.find(s => s.id === storyId);
      if (!story) continue;
      for (const c of storyComments.slice(0, 3)) {
        const text = (c.text || "").replace(/<[^>]+>/g, "").trim().slice(0, 500);
        if (text.length > 30) {
          quotes.push(
            `- @${c.by}: "${text}"\n  (回复: "${story.title}", HN ${story.score}分, https://news.ycombinator.com/item?id=${storyId})`
          );
        }
      }
      if (quotes.length >= 10) break;
    }
    if (quotes.length > 0) {
      parts.push("**HN 用户原话（请在分析中引用 2-3 条）：**\n" + quotes.join("\n"));
    }
  }

  // 2. Reddit user posts with selftext
  if (primarySources.includes("reddit")) {
    const posts = (data.reddit?.posts || []).filter(p => p.selftext.length > 50);
    if (posts.length > 0) {
      const quotes = posts.slice(0, 5).map(p =>
        `- r/${p.subreddit} @${p.author}: "${p.selftext.slice(0, 500)}"\n  链接: ${p.url}`
      );
      parts.push("**Reddit 帖子原文（请引用有价值的用户观点）：**\n" + quotes.join("\n"));
    }
  }

  // 3. Cross-source signal: find topics appearing in 2+ sources
  const crossSignals: string[] = [];
  const hnTitles = [...(data.hn.top || []), ...(data.hn.show || [])].map(s => (s.title || "").toLowerCase());
  const phNames = (data.producthunt.posts || []).map(p => p.name.toLowerCase());
  const redditTitles = (data.reddit?.posts || []).map(p => p.title.toLowerCase());
  const ghNames = [...(data.github.weekly || []), ...(data.github.daily || [])].map(r => r.name.toLowerCase());

  // Check PH products appearing on HN
  for (const p of (data.producthunt.posts || []).slice(0, 10)) {
    const nameLower = p.name.toLowerCase();
    const hnMatch = hnTitles.find(t => t.includes(nameLower) || nameLower.includes(t.split(":")[0].trim().slice(0, 15)));
    if (hnMatch) {
      crossSignals.push(`"${p.name}" 同时出现在 PH 和 HN`);
    }
  }
  // Check GitHub repos appearing on HN
  for (const name of ghNames.slice(0, 10)) {
    if (hnTitles.some(t => t.includes(name))) {
      crossSignals.push(`"${name}" 同时出现在 GitHub Trending 和 HN`);
    }
  }
  // Check Reddit topics overlapping with HN
  for (const p of (data.reddit?.posts || []).slice(0, 10)) {
    const keywords = p.title.toLowerCase().split(/\s+/).filter(w => w.length > 5);
    for (const kw of keywords.slice(0, 3)) {
      if (hnTitles.some(t => t.includes(kw))) {
        crossSignals.push(`关键词 "${kw}" 同时出现在 Reddit r/${p.subreddit} 和 HN`);
        break;
      }
    }
  }
  if (crossSignals.length > 0) {
    parts.push("**跨源信号（多个数据源同时出现 = 信号更强）：**\n" + crossSignals.slice(0, 5).map(s => `- ${s}`).join("\n"));
  }

  // 4. Relevant URLs for LLM to include in output
  const urls: string[] = [];
  if (primarySources.some(s => s.startsWith("hn"))) {
    const topStories = [...(data.hn.top || [])].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5);
    for (const s of topStories) {
      const hnLink = `https://news.ycombinator.com/item?id=${s.id}`;
      if (s.url) {
        urls.push(`- [${s.title}](${s.url}) | [HN讨论](${hnLink}) (${s.score}分, ${s.descendants || 0}评论)`);
      } else {
        urls.push(`- [${s.title}](${hnLink}) (${s.score}分, ${s.descendants || 0}评论)`);
      }
    }
  }
  if (primarySources.includes("producthunt")) {
    for (const p of (data.producthunt.posts || []).slice(0, 5)) {
      if (p.url) urls.push(`- PH: [${p.name}](${p.url}) — ${p.tagline.slice(0, 80)}`);
    }
  }
  if (primarySources.includes("reddit")) {
    for (const p of (data.reddit?.posts || []).slice(0, 5)) {
      if (p.url) urls.push(`- Reddit: [${p.title.slice(0, 60)}](${p.url}) (r/${p.subreddit})`);
    }
  }
  if (primarySources.includes("github_trending")) {
    for (const r of [...(data.github.weekly || [])].slice(0, 5)) {
      urls.push(`- GitHub: [${r.name}](${r.url}) ⭐${r.stars} (+${r.starsToday}/周) — ${r.description?.slice(0, 60) || ""}`);
    }
  }
  if (urls.length > 0) {
    parts.push("**相关链接（请在分析中附带链接）：**\n" + urls.join("\n"));
  }

  if (parts.length === 0) return "";
  return "\n\n---\n**以下是补充上下文数据，请在分析中引用用户原话（@username: \"...\"）和链接：**\n\n" + parts.join("\n\n");
}

/**
 * Run a solver and produce a full QuestionData object.
 * Enriches raw output with context (user quotes, URLs, cross-source signals)
 * then enhances with LLM analysis.
 */
export async function runSolver(
  solver: QuestionSolver,
  data: CollectedData,
  sourceAvailability: Record<string, boolean>,
  sortOrder: number
): Promise<QuestionData> {
  const signal = computeSignal(solver.primarySources, sourceAvailability);
  const result = await solver.solve(data, sourceAvailability);

  // Enrich raw output with context data for LLM
  const contextBlock = buildContextBlock(data, solver.primarySources);
  const enrichedAnswer = result.answerMd + contextBlock;

  // LLM enhancement: takes raw programmatic output → readable analysis
  const enhanced = await enhanceWithLLM({
    question: solver.title,
    rawAnswer: enrichedAnswer,
    rawTakeaway: result.takeawayMd,
  });

  return {
    id: `${solver.key}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`,
    questionKey: solver.key,
    sectionKey: solver.section,
    questionTitle: solver.title,
    signalScore: signal.score as SignalScore,
    signalLabel: signal.label,
    sourceLabels: getSourceLabels(signal.activeSources),
    answerMd: enhanced.answerMd,
    takeawayMd: enhanced.takeawayMd,
    sortOrder,
  };
}
