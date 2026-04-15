/**
 * Product Hunt Collector
 *
 * Strategy:
 * 1. If PRODUCTHUNT_ACCESS_TOKEN set → use official GraphQL API
 * 2. Else → use PH RSS feed (stable, no auth needed)
 * 3. Else → return empty (graceful degradation)
 */

import { XMLParser } from "fast-xml-parser";
import { fetchWithProxy } from "./fetch-with-proxy";

export interface ProductHuntPost {
  id: string;
  name: string;
  tagline: string;
  url: string;
  votesCount: number;
  commentsCount: number;
  website: string;
  topics: string[];
  thumbnail: string;
  createdAt: string;
}

const PH_API = "https://api.producthunt.com/v2/api/graphql";
const PH_RSS = "https://www.producthunt.com/feed";

/**
 * Fetch top posts from Product Hunt
 */
export async function collectProductHunt(
  limit = 20
): Promise<ProductHuntPost[]> {
  const token = process.env.PRODUCTHUNT_ACCESS_TOKEN;

  if (token) {
    console.log("[PH] Using official API...");
    const posts = await collectViaOfficialAPI(token, limit);
    if (posts.length > 0) return posts;
    console.log("[PH] Official API returned no results, falling back to RSS...");
  }

  // Fallback: RSS feed
  console.log("[PH] Using RSS feed...");
  const posts = await collectViaRSS(limit);
  if (posts.length > 0) return posts;

  console.log("[PH] All methods failed, returning empty");
  return [];
}

/**
 * Official GraphQL API (requires token)
 */
async function collectViaOfficialAPI(
  token: string,
  limit: number
): Promise<ProductHuntPost[]> {
  const query = `
    query {
      posts(order: VOTES, first: ${limit}) {
        edges {
          node {
            id
            name
            tagline
            url
            votesCount
            commentsCount
            website
            thumbnail { url }
            topics { edges { node { name } } }
            createdAt
          }
        }
      }
    }
  `;

  try {
    const res = await fetchWithProxy(PH_API, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ query }),
    });

    if (!res.ok) {
      console.error(`[PH] Official API error: ${res.status}`);
      return [];
    }

    const data = await res.json();
    return parseGraphQLResponse(data);
  } catch (err) {
    console.error("[PH] Official API failed:", err);
    return [];
  }
}

/**
 * RSS feed — stable, no auth needed.
 * PH publishes an RSS feed at /feed with today's featured products.
 */
async function collectViaRSS(limit: number): Promise<ProductHuntPost[]> {
  try {
    // Try proxy first, then direct fetch on ECONNRESET
    let res: Response;
    try {
      res = await fetchWithProxy(PH_RSS, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "application/atom+xml, application/rss+xml, application/xml, text/xml",
        },
        signal: AbortSignal.timeout(15000),
      });
    } catch (proxyErr) {
      const msg = proxyErr instanceof Error ? proxyErr.message : "";
      if (msg.includes("fetch failed") || msg.includes("ECONNRESET")) {
        console.log("[PH] Proxy failed, trying direct fetch...");
        res = await fetch(PH_RSS, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            Accept: "application/atom+xml, application/rss+xml, application/xml, text/xml",
          },
          signal: AbortSignal.timeout(15000),
        });
      } else {
        throw proxyErr;
      }
    }

    if (!res.ok) {
      console.error(`[PH] RSS feed error: ${res.status}`);
      return [];
    }

    const xml = await res.text();
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
    });
    const feed = parser.parse(xml);

    // PH returns Atom format: feed > entry[]
    // Also handle RSS format: rss > channel > item[] as fallback
    let items: Record<string, unknown>[] = [];

    if (feed?.feed?.entry) {
      // Atom format
      const entries = feed.feed.entry;
      items = Array.isArray(entries) ? entries : [entries];
      console.log(`[PH] Detected Atom feed with ${items.length} entries`);
    } else if (feed?.rss?.channel?.item) {
      // RSS format
      const rssItems = feed.rss.channel.item;
      items = Array.isArray(rssItems) ? rssItems : [rssItems];
      console.log(`[PH] Detected RSS feed with ${items.length} items`);
    } else {
      console.error("[PH] RSS: unexpected feed structure, keys:", Object.keys(feed || {}));
      return [];
    }

    const posts: ProductHuntPost[] = items.slice(0, limit).map(
      (item: Record<string, unknown>, idx: number) => {
        const title = String(item.title || "");
        // Atom uses <link href="...">, may be array or object; RSS uses <link>text</link>
        let link = "";
        if (Array.isArray(item.link)) {
          const alt = (item.link as Record<string, string>[]).find(
            (l) => l["@_rel"] === "alternate"
          );
          link = alt?.["@_href"] || (item.link[0] as Record<string, string>)?.["@_href"] || "";
        } else if (typeof item.link === "object" && item.link !== null) {
          link = String((item.link as Record<string, unknown>)["@_href"] || "");
        } else {
          link = String(item.link || "");
        }
        // Atom content may be parsed as object { "#text": "...", "@_type": "html" }
        const rawContent = item.content || item.summary || item.description || "";
        const description = typeof rawContent === "object" && rawContent !== null
          ? String((rawContent as Record<string, unknown>)["#text"] || "")
          : String(rawContent);
        const pubDate = String(item.updated || item.published || item.pubDate || "");
        // Atom may have <id> tag
        const entryId = String(item.id || `ph-rss-${idx}`);

        // Extract tagline from description (often HTML, strip tags)
        const tagline = description.replace(/<[^>]+>/g, "").trim().slice(0, 200);

        return {
          id: entryId,
          name: title,
          tagline,
          url: link,
          votesCount: 0,
          commentsCount: 0,
          website: link,
          topics: [],
          thumbnail: "",
          createdAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
        };
      }
    );

    console.log(`[PH] Feed got ${posts.length} posts`);
    return posts;
  } catch (err) {
    console.error("[PH] RSS feed failed:", err);
    return [];
  }
}

function parseGraphQLResponse(data: Record<string, unknown>): ProductHuntPost[] {
  const root = data as { data?: { posts?: { edges?: Array<{ node: Record<string, unknown> }> } } };
  const edges = root?.data?.posts?.edges || [];

  const posts: ProductHuntPost[] = edges.map(
    (edge: { node: Record<string, unknown> }) => {
      const n = edge.node;
      const topics = n.topics as { edges?: Array<{ node: { name: string } }> } | undefined;
      const thumbnail = n.thumbnail as { url?: string } | undefined;

      return {
        id: String(n.id || ""),
        name: String(n.name || ""),
        tagline: String(n.tagline || ""),
        url: String(n.url || ""),
        votesCount: Number(n.votesCount || 0),
        commentsCount: Number(n.commentsCount || 0),
        website: String(n.website || ""),
        thumbnail: thumbnail?.url || "",
        topics: topics?.edges?.map((t) => t.node.name) || [],
        createdAt: String(n.createdAt || new Date().toISOString()),
      };
    }
  );

  console.log(`[PH] Got ${posts.length} posts`);
  return posts;
}

export async function collectAllProductHunt() {
  const posts = await collectProductHunt(20);
  return { posts };
}
