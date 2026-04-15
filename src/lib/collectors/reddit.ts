/**
 * Reddit Collector
 *
 * Collects posts from indie developer / builder subreddits.
 * Strategy: RSS/Atom feed via proxy (JSON API returns 403).
 */

import { XMLParser } from "fast-xml-parser";
import { fetchWithProxy } from "./fetch-with-proxy";

export interface RedditPost {
  id: string;
  title: string;
  score: number;
  numComments: number;
  selftext: string;
  url: string;
  subreddit: string;
  createdUtc: number;
  author: string;
}

const SUBREDDITS = [
  "SideProject",
  "indiehackers",
  "SaaS",
  "webdev",
  "startups",
];

/**
 * Fetch subreddit via RSS/Atom feed (works through proxy, unlike JSON API).
 */
async function fetchSubredditRSS(
  subreddit: string,
  limit = 25
): Promise<RedditPost[]> {
  try {
    const url = `https://www.reddit.com/r/${subreddit}/hot.rss?limit=${limit}`;
    const res = await fetchWithProxy(url, {
      headers: { "User-Agent": "DialyGold/1.0 (daily intelligence dashboard)" },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      console.error(`[Reddit] r/${subreddit} RSS HTTP ${res.status}`);
      return [];
    }

    const xml = await res.text();
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      processEntities: false,
      htmlEntities: true,
    });
    const feed = parser.parse(xml);

    // Reddit RSS returns Atom format: feed > entry[]
    let entries = feed?.feed?.entry;
    if (!entries) return [];
    if (!Array.isArray(entries)) entries = [entries];

    return (entries as Record<string, unknown>[]).slice(0, limit).map((entry) => {
      const title = String(entry.title || "").replace(/\[.*?\]\s*/, "");

      // Atom link can be object with @_href or array of links
      let postUrl = "";
      if (Array.isArray(entry.link)) {
        const alt = (entry.link as Record<string, string>[]).find(
          (l) => l["@_rel"] === "alternate"
        );
        postUrl = alt?.["@_href"] || (entry.link[0] as Record<string, string>)?.["@_href"] || "";
      } else if (typeof entry.link === "object" && entry.link !== null) {
        postUrl = (entry.link as Record<string, string>)["@_href"] || "";
      }

      const content = String(entry.content || entry.summary || "");
      const selftext = content.replace(/<[^>]+>/g, "").trim().slice(0, 2000);
      const updated = String(entry.updated || entry.published || "");
      const author = typeof entry.author === "object" && entry.author !== null
        ? String((entry.author as Record<string, unknown>).name || "")
        : String(entry.author || "");

      // Extract post ID from URL (reddit.com/r/sub/comments/ID/...)
      const idMatch = postUrl.match(/\/comments\/(\w+)/);
      const id = idMatch?.[1] || String(entry.id || "");

      return {
        id,
        title,
        score: 0, // RSS doesn't include score
        numComments: 0, // RSS doesn't include comment count
        selftext,
        url: postUrl,
        subreddit,
        createdUtc: updated ? Math.floor(new Date(updated).getTime() / 1000) : 0,
        author,
      };
    });
  } catch (err) {
    console.error(
      `[Reddit] r/${subreddit} failed:`,
      err instanceof Error ? err.message : err
    );
    return [];
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function collectAllReddit() {
  console.log("[Reddit] Collecting from subreddits:", SUBREDDITS.join(", "));

  const allPosts: RedditPost[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < SUBREDDITS.length; i++) {
    const sub = SUBREDDITS[i];
    const posts = await fetchSubredditRSS(sub);

    for (const post of posts) {
      if (!seenIds.has(post.id)) {
        seenIds.add(post.id);
        allPosts.push(post);
      }
    }

    console.log(`  r/${sub}: ${posts.length} posts`);

    // Rate limit: 1s delay between subreddits
    if (i < SUBREDDITS.length - 1) {
      await sleep(1000);
    }
  }

  console.log(`[Reddit] Total: ${allPosts.length} unique posts`);
  return { posts: allPosts };
}
