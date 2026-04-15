/**
 * V2EX Collector
 *
 * Collects hot topics from v2ex.com — the largest
 * Chinese developer community. Provides the "China angle"
 * for cross-market analysis (Q16).
 */

import { fetchWithProxy } from "./fetch-with-proxy";

export interface V2EXTopic {
  id: number;
  title: string;
  content: string;
  replies: number;
  node: string;
  member: string;
  created: number;
  url: string;
}

const USER_AGENT = "DialyGold/1.0 (daily intelligence dashboard)";

/**
 * Try V2 API first (newer), fallback to V1.
 */
export async function collectAllV2EX() {
  console.log("[V2EX] Collecting hot topics...");

  let topics = await fetchV2API();
  if (topics.length === 0) {
    console.log("[V2EX] V2 API failed, trying V1...");
    topics = await fetchV1API();
  }

  console.log(`[V2EX] Total: ${topics.length} topics`);
  return { topics };
}

async function fetchV2API(): Promise<V2EXTopic[]> {
  try {
    const res = await fetchWithProxy(
      "https://www.v2ex.com/api/v2/nodes/hot/topics?p=1",
      {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
      }
    );

    if (!res.ok) {
      console.error(`[V2EX] V2 API HTTP ${res.status}`);
      return [];
    }

    const json = await res.json() as {
      result?: Array<{
        id: number;
        title: string;
        content: string;
        replies: number;
        node?: { name: string };
        member?: { username: string };
        created: number;
        url: string;
      }>;
    };

    return (json.result || []).map((t) => ({
      id: t.id,
      title: t.title,
      content: (t.content || "").slice(0, 500),
      replies: t.replies || 0,
      node: t.node?.name || "",
      member: t.member?.username || "",
      created: t.created,
      url: t.url || `https://www.v2ex.com/t/${t.id}`,
    }));
  } catch (err) {
    console.error(
      "[V2EX] V2 API failed:",
      err instanceof Error ? err.message : err
    );
    return [];
  }
}

async function fetchV1API(): Promise<V2EXTopic[]> {
  try {
    const res = await fetchWithProxy(
      "https://www.v2ex.com/api/topics/hot.json",
      {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/json",
        },
      }
    );

    if (!res.ok) {
      console.error(`[V2EX] V1 API HTTP ${res.status}`);
      return [];
    }

    const json = await res.json() as Array<{
      id: number;
      title: string;
      content: string;
      replies: number;
      node?: { name: string };
      member?: { username: string };
      created: number;
      url: string;
    }>;

    return (json || []).map((t) => ({
      id: t.id,
      title: t.title,
      content: (t.content || "").slice(0, 500),
      replies: t.replies || 0,
      node: t.node?.name || "",
      member: t.member?.username || "",
      created: t.created,
      url: t.url || `https://www.v2ex.com/t/${t.id}`,
    }));
  } catch (err) {
    console.error(
      "[V2EX] V1 API failed:",
      err instanceof Error ? err.message : err
    );
    return [];
  }
}
