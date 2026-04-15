/**
 * GitHub Trending Collector
 * Scrapes github.com/trending since there's no official API for trending
 */

import { fetchWithProxy } from "./fetch-with-proxy";

export interface GitHubTrendingRepo {
  name: string; // "owner/repo"
  description: string;
  language: string;
  stars: number;
  starsToday: number;
  forks: number;
  url: string;
}

/**
 * Fetch GitHub trending repos by scraping the HTML page
 */
export async function collectGitHubTrending(
  period: "daily" | "weekly" = "weekly",
  language = ""
): Promise<GitHubTrendingRepo[]> {
  const url = `https://github.com/trending${
    language ? `/${language}` : ""
  }?since=${period}`;

  console.log(`[GitHub] Fetching trending: ${url}`);

  const res = await fetchWithProxy(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) DialyGold/1.0",
      Accept: "text/html",
    },
  });

  if (!res.ok) {
    console.error(`[GitHub] Error: ${res.status}`);
    return [];
  }

  const html = await res.text();
  return parseTrendingHTML(html);
}

function parseTrendingHTML(html: string): GitHubTrendingRepo[] {
  const repos: GitHubTrendingRepo[] = [];

  // Extract each repo article
  const articleRegex =
    /<article class="Box-row">([\s\S]*?)<\/article>/g;
  let match;

  while ((match = articleRegex.exec(html)) !== null) {
    const block = match[1];

    // Name: /owner/repo
    const nameMatch = block.match(
      /href="\/([^"]+)"[\s\S]*?<span class="text-normal">/
    );
    const hrefMatch = block.match(/href="(\/[^"]+?)"/);
    const name = hrefMatch ? hrefMatch[1].slice(1) : "";

    // Description
    const descMatch = block.match(/<p class="col-9[^"]*">([\s\S]*?)<\/p>/);
    const description = descMatch
      ? descMatch[1].trim().replace(/<[^>]+>/g, "")
      : "";

    // Language
    const langMatch = block.match(
      /itemprop="programmingLanguage">([\s\S]*?)<\/span>/
    );
    const language = langMatch ? langMatch[1].trim() : "";

    // Stars total
    const starsMatch = block.match(
      /href="\/[^"]+\/stargazers"[\s\S]*?>([\s\S]*?)<\/a>/
    );
    const stars = starsMatch
      ? parseInt(starsMatch[1].replace(/[^0-9]/g, ""), 10) || 0
      : 0;

    // Stars today/this week
    const starsTodayMatch = block.match(
      /(\d[\d,]*)\s+stars?\s+(today|this week|this month)/i
    );
    const starsToday = starsTodayMatch
      ? parseInt(starsTodayMatch[1].replace(/,/g, ""), 10) || 0
      : 0;

    // Forks
    const forksMatch = block.match(
      /href="\/[^"]+\/forks"[\s\S]*?>([\s\S]*?)<\/a>/
    );
    const forks = forksMatch
      ? parseInt(forksMatch[1].replace(/[^0-9]/g, ""), 10) || 0
      : 0;

    if (name) {
      repos.push({
        name,
        description,
        language,
        stars,
        starsToday,
        forks,
        url: `https://github.com/${name}`,
      });
    }
  }

  console.log(`[GitHub] Parsed ${repos.length} trending repos`);
  return repos;
}

/**
 * Run full GitHub collection.
 * Fetches overall trending + language-specific trending to maximize coverage.
 */
export async function collectAllGitHub() {
  const weekly = await collectGitHubTrending("weekly");
  const daily = await collectGitHubTrending("daily");

  // Also fetch trending by key languages for broader coverage
  const languages = ["typescript", "python", "rust", "go"];
  const byLang: GitHubTrendingRepo[] = [];

  for (const lang of languages) {
    const repos = await collectGitHubTrending("weekly", lang);
    byLang.push(...repos);
  }

  // Deduplicate across all sources
  const seen = new Set<string>();
  const dedup = (repos: GitHubTrendingRepo[]) =>
    repos.filter((r) => {
      if (seen.has(r.name)) return false;
      seen.add(r.name);
      return true;
    });

  const allWeekly = dedup([...weekly, ...byLang]);
  const allDaily = dedup(daily);

  console.log(`[GitHub] Total unique repos: ${allWeekly.length} weekly, ${allDaily.length} daily`);

  return { weekly: allWeekly, daily: allDaily };
}
