/**
 * Google Trends Collector
 *
 * 数据来源说明：
 * - RSS feed (trends.google.com/trending/rss) — 公开可用，无需代理，返回各地区每日热搜
 * - 多地区采集 (US, GB, IN, JP, DE) — 扩大覆盖面，捕获不同市场的开发者趋势
 * - 开发者关键词过滤 — 从通用热搜中识别开发者相关话题并标记 seedKeyword
 *
 * 为什么不用 google-trends-api npm 包？
 * - Google 已封锁旧 API 端点（返回 404 或 429）
 * - 通过 Clash 等代理访问会触发 Google 验证码
 * - npm 包的 HttpsProxyAgent 存在 circular JSON bug
 * - 测试日期：2026-04-13，结论：不可用
 *
 * 为什么不用 SerpAPI？
 * - 需要付费 API key（免费额度 100 次/月）
 * - 如果配置了 SERPAPI_KEY，仍然会尝试（作为增强数据源）
 *
 * 刘小排方法论关联：
 * "翻石头不需要最贵的铲子，需要的是翻得最多"
 * RSS 数据虽然不如 API 精确，但稳定、免费、覆盖广。
 * 配合 HN/GitHub/PH 交叉验证（Q2/Q15 的 fallback 逻辑），
 * 足够识别真实的开发者趋势信号。
 */

import { XMLParser } from "fast-xml-parser";
import { fetchWithProxy } from "./fetch-with-proxy";

export interface GoogleTrendsItem {
  query: string;
  growth: number; // traffic volume or percentage
  category: "rising" | "top" | "declining";
  relatedTopics: string[];
  seedKeyword?: string; // which dev keyword this matches
}

// Dev/tech keywords for identifying developer-relevant trends from generic RSS
// Only query text (title) is matched — NOT related topics (too noisy)
// Keywords must be specific enough to avoid false positives (e.g. "ai" alone is too broad)
const DEV_KEYWORDS: { keyword: string; seedKeyword: string }[] = [
  // AI/ML tools (compound terms to avoid matching unrelated items)
  { keyword: "chatgpt", seedKeyword: "ai coding tool" },
  { keyword: "claude ai", seedKeyword: "ai coding tool" },
  { keyword: "gemini ai", seedKeyword: "ai coding tool" },
  { keyword: "copilot", seedKeyword: "ai coding tool" },
  { keyword: "openai", seedKeyword: "ai coding tool" },
  { keyword: "gpt-", seedKeyword: "ai coding tool" },
  { keyword: "ai agent", seedKeyword: "ai agent framework" },
  { keyword: "ai tool", seedKeyword: "ai coding tool" },
  { keyword: "ai coding", seedKeyword: "ai coding tool" },
  { keyword: "machine learning", seedKeyword: "ai coding tool" },
  { keyword: "deep learning", seedKeyword: "ai coding tool" },
  { keyword: "llm", seedKeyword: "ai coding tool" },
  { keyword: "artificial intelligence", seedKeyword: "ai coding tool" },
  // Dev/coding
  { keyword: "coding", seedKeyword: "ai coding tool" },
  { keyword: "programming", seedKeyword: "ai coding tool" },
  { keyword: "developer", seedKeyword: "build saas" },
  { keyword: "github", seedKeyword: "indie hacker" },
  { keyword: "open source", seedKeyword: "indie hacker" },
  // Products/platforms
  { keyword: "saas", seedKeyword: "build saas" },
  { keyword: "startup", seedKeyword: "build saas" },
  { keyword: "software", seedKeyword: "build saas" },
  // Specific tech brands/products
  { keyword: "nvidia", seedKeyword: "ai coding tool" },
  { keyword: "tesla ai", seedKeyword: "ai agent framework" },
  { keyword: "apple developer", seedKeyword: "build saas" },
  { keyword: "android", seedKeyword: "build saas" },
  { keyword: "chrome", seedKeyword: "build saas" },
  { keyword: "python", seedKeyword: "ai coding tool" },
  { keyword: "javascript", seedKeyword: "build saas" },
  { keyword: "rust lang", seedKeyword: "build saas" },
  { keyword: "api", seedKeyword: "mcp server" },
  { keyword: "cloud computing", seedKeyword: "build saas" },
  { keyword: "cybersecurity", seedKeyword: "build saas" },
  { keyword: "blockchain", seedKeyword: "indie hacker" },
  { keyword: "crypto", seedKeyword: "indie hacker" },
];

// Multi-region RSS feeds for broader coverage
const RSS_FEEDS: { geo: string; label: string; url: string }[] = [
  { geo: "US", label: "美国", url: "https://trends.google.com/trending/rss?geo=US" },
  { geo: "GLOBAL", label: "全球", url: "https://trends.google.com/trending/rss" },
  { geo: "GB", label: "英国", url: "https://trends.google.com/trending/rss?geo=GB" },
  { geo: "IN", label: "印度", url: "https://trends.google.com/trending/rss?geo=IN" },
  { geo: "JP", label: "日本", url: "https://trends.google.com/trending/rss?geo=JP" },
];

// Keywords to check for declining interest (Q15) — used by SerpAPI only
const DECLINING_CHECK_KEYWORDS = [
  "prompt engineering",
  "langchain",
  "chatgpt plugins",
  "vector database",
  "stable diffusion",
  "no code platform",
  "web3 development",
];

/**
 * Attempt to fetch Google Trends data.
 * Returns empty array if unavailable (graceful degradation).
 */
export async function collectGoogleTrends(): Promise<GoogleTrendsItem[]> {
  const items: GoogleTrendsItem[] = [];
  const seenQueries = new Set<string>();

  // Tier 1: RSS feeds from multiple regions (free, stable)
  console.log("[Google Trends] Collecting RSS from multiple regions...");
  const rssResults = await Promise.allSettled(
    RSS_FEEDS.map((feed) => collectSingleRSS(feed.url, feed.geo, feed.label))
  );

  for (const result of rssResults) {
    if (result.status === "fulfilled") {
      for (const item of result.value) {
        const key = item.query.toLowerCase();
        if (!seenQueries.has(key)) {
          seenQueries.add(key);
          items.push(item);
        }
      }
    }
  }

  console.log(`[Google Trends] RSS total: ${items.length} unique items across ${RSS_FEEDS.length} regions`);

  // Tag dev-relevant items with seedKeyword (query text only, not related topics)
  let devTagged = 0;
  for (const item of items) {
    if (!item.seedKeyword) {
      const match = matchDevKeyword(item.query);
      if (match) {
        item.seedKeyword = match;
        devTagged++;
      }
    }
  }
  console.log(`[Google Trends] Dev-relevant items tagged: ${devTagged}/${items.length}`);

  // Tier 2: SerpAPI (if configured, enhances with dev-specific queries + declining data)
  const serpApiKey = process.env.SERPAPI_KEY;
  if (serpApiKey) {
    console.log("[Google Trends] Enhancing with SerpAPI...");
    const serpItems = await collectViaSerpAPI(serpApiKey);
    for (const si of serpItems) {
      const key = si.query.toLowerCase();
      if (!seenQueries.has(key)) {
        seenQueries.add(key);
        items.push(si);
      }
    }
    console.log(`[Google Trends] After SerpAPI: ${items.length} total items`);
  }

  if (items.length === 0) {
    console.log("[Google Trends] All methods returned empty");
  }

  return items;
}

// ================================================================
// RSS feed collection (single region)
// ================================================================

async function collectSingleRSS(
  url: string,
  geo: string,
  label: string
): Promise<GoogleTrendsItem[]> {
  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "application/rss+xml, application/xml, text/xml",
  };

  try {
    // Try with proxy first, fall back to direct fetch if proxy causes ECONNRESET
    let res: Response;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000); // 8s per region
    try {
      res = await fetchWithProxy(url, { headers, signal: controller.signal });
    } catch {
      // Proxy failed (common: ECONNRESET when Clash interferes with Google)
      // Fall back to direct fetch — RSS feeds are public and usually work without proxy
      res = await fetch(url, { headers, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }

    if (!res.ok) {
      console.error(`[Google Trends] RSS ${geo} error: ${res.status}`);
      return [];
    }

    const xml = await res.text();
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
    });
    const feed = parser.parse(xml);

    const channel = feed?.rss?.channel;
    if (!channel) return [];

    let rssItems = channel.item;
    if (!rssItems) return [];
    if (!Array.isArray(rssItems)) rssItems = [rssItems];

    const trends: GoogleTrendsItem[] = rssItems.map(
      (item: Record<string, unknown>) => {
        const title = String(item.title || "");
        const traffic = String(
          (item as Record<string, unknown>)["ht:approx_traffic"] || ""
        );
        const growth = parseTrafficToGrowth(traffic);
        const newsItem = (item as Record<string, unknown>)["ht:news_item"];
        const relatedTopics = extractRelatedTopics(newsItem);

        return {
          query: title,
          growth,
          category: "rising" as const,
          relatedTopics,
        };
      }
    );

    console.log(`[Google Trends] RSS ${geo}(${label}): ${trends.length} items`);
    return trends;
  } catch (err) {
    console.error(`[Google Trends] RSS ${geo} failed:`, err);
    return [];
  }
}

// ================================================================
// SerpAPI (paid, optional enhancement)
// ================================================================

async function collectViaSerpAPI(
  apiKey: string
): Promise<GoogleTrendsItem[]> {
  const items: GoogleTrendsItem[] = [];
  const DEV_SEED_KEYWORDS = [
    "ai coding tool",
    "build saas",
    "vibe coding",
    "ai agent framework",
    "indie hacker",
    "mcp server",
    "claude code",
  ];

  for (const q of DEV_SEED_KEYWORDS.slice(0, 5)) {
    try {
      const url = `https://serpapi.com/search.json?engine=google_trends&q=${encodeURIComponent(q)}&api_key=${apiKey}`;
      const res = await fetchWithProxy(url);

      if (!res.ok) {
        console.error(`[Google Trends] SerpAPI error for "${q}": ${res.status}`);
        continue;
      }

      const data = (await res.json()) as Record<string, unknown>;
      const interestOverTime = data.interest_over_time as
        | { timeline_data?: Array<{ values: Array<{ value: string }> }> }
        | undefined;

      if (interestOverTime?.timeline_data) {
        const timeline = interestOverTime.timeline_data;
        if (timeline.length >= 2) {
          const latest = parseInt(timeline[timeline.length - 1].values[0].value || "0");
          const prev = parseInt(timeline[timeline.length - 2].values[0].value || "0");
          const growth = prev > 0 ? ((latest - prev) / prev) * 100 : 0;

          items.push({
            query: q,
            growth,
            category: growth > 10 ? "rising" : growth < -10 ? "declining" : "top",
            relatedTopics: [],
            seedKeyword: q,
          });
        }
      }

      const relatedQueries = data.related_queries as
        | { rising?: Array<{ query: string; value: number }> }
        | undefined;
      if (relatedQueries?.rising) {
        for (const rq of relatedQueries.rising.slice(0, 3)) {
          if (!items.some((i) => i.query.toLowerCase() === rq.query.toLowerCase())) {
            items.push({
              query: rq.query,
              growth: rq.value || 0,
              category: "rising",
              relatedTopics: [q],
              seedKeyword: q,
            });
          }
        }
      }
    } catch (err) {
      console.error(`[Google Trends] SerpAPI failed for "${q}":`, err);
    }
  }

  // Declining keywords check
  for (const kw of DECLINING_CHECK_KEYWORDS.slice(0, 5)) {
    try {
      const url = `https://serpapi.com/search.json?engine=google_trends&q=${encodeURIComponent(kw)}&data_type=TIMESERIES&api_key=${apiKey}`;
      const res = await fetchWithProxy(url);
      if (!res.ok) continue;

      const data = (await res.json()) as Record<string, unknown>;
      const iot = data.interest_over_time as
        | { timeline_data?: Array<{ values: Array<{ value: string }> }> }
        | undefined;

      if (iot?.timeline_data && iot.timeline_data.length >= 4) {
        const tl = iot.timeline_data;
        const recent = tl.slice(-2);
        const earlier = tl.slice(-4, -2);
        const recentAvg = recent.reduce((s, t) => s + parseInt(t.values[0].value || "0"), 0) / 2;
        const earlierAvg = earlier.reduce((s, t) => s + parseInt(t.values[0].value || "0"), 0) / 2;

        if (earlierAvg > 0) {
          const change = ((recentAvg - earlierAvg) / earlierAvg) * 100;
          if (change < -10) {
            items.push({
              query: kw,
              growth: Math.round(change),
              category: "declining",
              relatedTopics: [],
            });
          }
        }
      }
    } catch {
      // Skip individual keyword failures
    }
  }

  console.log(`[Google Trends] SerpAPI got ${items.length} items`);
  return items;
}

// ================================================================
// Helpers
// ================================================================

function matchDevKeyword(query: string): string | undefined {
  // Only match against the query itself (not related topics — too noisy)
  const lower = query.toLowerCase();
  for (const { keyword, seedKeyword } of DEV_KEYWORDS) {
    if (lower.includes(keyword)) return seedKeyword;
  }
  return undefined;
}

function parseTrafficToGrowth(traffic: string): number {
  if (!traffic) return 0;
  const cleaned = traffic.replace(/[+,]/g, "").trim().toUpperCase();
  if (cleaned.endsWith("M")) return parseFloat(cleaned) * 1000000;
  if (cleaned.endsWith("K")) return parseFloat(cleaned) * 1000;
  return parseInt(cleaned) || 0;
}

function extractRelatedTopics(newsItem: unknown): string[] {
  if (!newsItem) return [];
  const items = Array.isArray(newsItem) ? newsItem : [newsItem];
  const topics: string[] = [];

  for (const item of items) {
    if (typeof item === "object" && item !== null) {
      const record = item as Record<string, unknown>;
      const title = record["ht:news_item_title"];
      if (title && typeof title === "string") {
        topics.push(title);
      }
    }
  }

  return topics.slice(0, 5);
}

export async function collectAllGoogleTrends() {
  const trends = await collectGoogleTrends();
  return { trends };
}
