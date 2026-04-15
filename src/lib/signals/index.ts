import { SignalScore, SIGNAL_LABELS } from "@/lib/types";

export type SourceAvailability = {
  hn_top: boolean;
  hn_show: boolean;
  hn_ask: boolean;
  hn_best: boolean;
  hn_comments: boolean;
  github_trending: boolean;
  producthunt: boolean;
  google_trends: boolean;
  toolify: boolean;
  taift: boolean;
  reddit: boolean;
  v2ex: boolean;
  huggingface: boolean;
};

/**
 * Calculate signal score based on which primary sources contributed data.
 *
 * Each question defines its primary sources. Signal = how many primary sources
 * had relevant data.
 *
 * ⚪ (0) = no primary source had data
 * 🟢 (1) = 1 primary source
 * 🟢🟢 (2) = 2 primary sources
 * 🟢🟢🟢 (3) = 3+ primary sources
 */
export function computeSignal(
  primarySources: string[],
  availableSources: Record<string, boolean>
): { score: SignalScore; label: string; activeSources: string[] } {
  const activeSources = primarySources.filter(
    (src) => availableSources[src] === true
  );
  const count = activeSources.length;

  const score: SignalScore = count >= 3 ? 3 : count >= 2 ? 2 : count >= 1 ? 1 : 0;

  return {
    score,
    label: SIGNAL_LABELS[score],
    activeSources,
  };
}

/**
 * Source display names
 */
export const SOURCE_DISPLAY_NAMES: Record<string, string> = {
  hn_top: "HN Top",
  hn_show: "HN Show",
  hn_ask: "HN Ask",
  hn_best: "HN Best",
  hn_comments: "HN Comments",
  github_trending: "GitHub Trending",
  producthunt: "Product Hunt",
  google_trends: "Google Trends",
  toolify: "Toolify.ai",
  taift: "TAIFT",
  reddit: "Reddit",
  v2ex: "V2EX",
  huggingface: "HuggingFace",
};

export function getSourceLabels(sourceKeys: string[]): string[] {
  return sourceKeys.map((k) => SOURCE_DISPLAY_NAMES[k] || k);
}
