/**
 * Hacker News Collector
 * Uses the official HN Firebase API:
 * - https://hacker-news.firebaseio.com/v0/
 */

import { fetchWithProxy } from "./fetch-with-proxy";

export interface HNItem {
  id: number;
  type: string;
  by?: string;
  time: number;
  title?: string;
  url?: string;
  text?: string;
  score?: number;
  descendants?: number; // comment count
  kids?: number[];
}

const BASE = "https://hacker-news.firebaseio.com/v0";

async function fetchJSON<T>(url: string, retries = 2): Promise<T> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchWithProxy(url, {
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`HN API error: ${res.status} ${url}`);
      return res.json() as Promise<T>;
    } catch (err) {
      if (attempt < retries) {
        console.log(`[HN] Retry ${attempt + 1}/${retries} for ${url.split("/").pop()}`);
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw new Error("unreachable");
}

async function fetchItem(id: number): Promise<HNItem> {
  return fetchJSON<HNItem>(`${BASE}/item/${id}.json`);
}

async function fetchStoryIds(
  endpoint: string,
  limit: number
): Promise<number[]> {
  const ids = await fetchJSON<number[]>(`${BASE}/${endpoint}.json`);
  return ids.slice(0, limit);
}

async function fetchStories(
  endpoint: string,
  limit: number
): Promise<HNItem[]> {
  const ids = await fetchStoryIds(endpoint, limit);
  const items = await Promise.all(ids.map(fetchItem));
  return items.filter((item) => item && item.title);
}

/**
 * Fetch top comments for a story (1 level deep)
 */
async function fetchComments(
  storyId: number,
  limit = 10
): Promise<HNItem[]> {
  const story = await fetchItem(storyId);
  if (!story.kids || story.kids.length === 0) return [];
  const commentIds = story.kids.slice(0, limit);
  const comments = await Promise.all(commentIds.map(fetchItem));
  return comments.filter((c) => c && c.text);
}

// --- Public API ---

export async function collectHNTop(limit = 30): Promise<HNItem[]> {
  return fetchStories("topstories", limit);
}

export async function collectHNShow(limit = 20): Promise<HNItem[]> {
  // Show HN stories
  const items = await fetchStories("showstories", limit);
  return items;
}

export async function collectHNAsk(limit = 10): Promise<HNItem[]> {
  return fetchStories("askstories", limit);
}

export async function collectHNBest(limit = 20): Promise<HNItem[]> {
  return fetchStories("beststories", limit);
}

export async function collectHNComments(
  storyIds: number[],
  commentsPerStory = 5
): Promise<{ storyId: number; comments: HNItem[] }[]> {
  const results = await Promise.all(
    storyIds.map(async (id) => {
      try {
        return {
          storyId: id,
          comments: await fetchComments(id, commentsPerStory),
        };
      } catch {
        return { storyId: id, comments: [] };
      }
    })
  );
  return results;
}

/**
 * Run full HN collection pipeline
 */
export async function collectAllHN() {
  console.log("[HN] Collecting top stories...");
  const top = await collectHNTop(30);
  console.log(`[HN] Got ${top.length} top stories`);

  console.log("[HN] Collecting Show HN...");
  const show = await collectHNShow(20);
  console.log(`[HN] Got ${show.length} Show HN stories`);

  console.log("[HN] Collecting Ask HN...");
  const ask = await collectHNAsk(10);
  console.log(`[HN] Got ${ask.length} Ask HN stories`);

  console.log("[HN] Collecting Best stories...");
  const best = await collectHNBest(20);
  console.log(`[HN] Got ${best.length} best stories`);

  // Collect comments from highest-scoring stories across all categories
  // Target: 80+ comments total
  const allStories = [...top, ...show, ...best];
  const uniqueIds = new Set<number>();
  const storyPool = allStories
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .filter((s) => {
      if (uniqueIds.has(s.id)) return false;
      uniqueIds.add(s.id);
      return (s.descendants || 0) > 5; // only stories with enough discussion
    })
    .slice(0, 20); // top 20 most discussed unique stories

  const commentStoryIds = storyPool.map((s) => s.id);
  console.log(`[HN] Collecting comments for ${commentStoryIds.length} top stories...`);

  let comments: { storyId: number; comments: HNItem[] }[] = [];
  try {
    comments = await collectHNComments(commentStoryIds, 10);
    const totalComments = comments.reduce(
      (acc, c) => acc + c.comments.length,
      0
    );
    console.log(`[HN] Got ${totalComments} comments`);
  } catch (err) {
    console.error(`[HN] Comment collection failed (stories still OK):`, err instanceof Error ? err.message : err);
  }

  return { top, show, ask, best, comments };
}
