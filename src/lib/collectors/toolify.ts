/**
 * Toolify.ai Collector
 *
 * Scrapes AI tool rankings from Toolify.ai to discover
 * which AI products have the highest traffic and growth.
 * Aligns with the "翻石头找蓝海" methodology.
 */

import { fetchWithProxy } from "./fetch-with-proxy";

export interface ToolifyItem {
  name: string;
  url: string;
  category: string;
  rank: number;
  description: string;
}

const TOOLIFY_URL = "https://www.toolify.ai/zh/Best-AI-Tools";

/**
 * Scrape Toolify.ai Best AI Tools page.
 */
export async function collectToolify(limit = 30): Promise<ToolifyItem[]> {
  try {
    console.log("[Toolify] Fetching AI tools ranking...");

    const res = await fetchWithProxy(TOOLIFY_URL, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      },
    });

    if (!res.ok) {
      console.error(`[Toolify] HTTP ${res.status} (likely Cloudflare protection)`);
      return [];
    }

    const html = await res.text();
    return parseToolifyHTML(html, limit);
  } catch (err) {
    console.error("[Toolify] Failed:", err);
    return [];
  }
}

/**
 * Parse Toolify HTML to extract tool listings.
 * Uses regex-based extraction since the page has a consistent structure.
 */
function parseToolifyHTML(html: string, limit: number): ToolifyItem[] {
  const tools: ToolifyItem[] = [];

  // Toolify lists tools in card/row format with links and descriptions.
  // Try multiple patterns to handle page structure changes.

  // Pattern 1: Extract from structured list items with tool name + description
  // Look for tool name links like <a href="/zh/tool/toolname">ToolName</a>
  const toolLinkRegex = /<a[^>]*href="(\/zh\/tool\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
  let match;
  const seen = new Set<string>();

  while ((match = toolLinkRegex.exec(html)) !== null && tools.length < limit) {
    const path = match[1];
    const name = match[2].trim();

    // Skip duplicates and navigation/menu items
    if (!name || name.length < 2 || name.length > 100 || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());

    // Try to find description near this link
    const linkPos = match.index;
    const surrounding = html.slice(linkPos, linkPos + 500);

    // Look for description text in nearby elements
    const descMatch = surrounding.match(/<p[^>]*class="[^"]*(?:desc|text|summary)[^"]*"[^>]*>([^<]+)<\/p>/i)
      || surrounding.match(/<span[^>]*class="[^"]*(?:desc|text|summary)[^"]*"[^>]*>([^<]+)<\/span>/i);
    const description = descMatch ? descMatch[1].trim() : "";

    // Try to find category
    const catMatch = surrounding.match(/class="[^"]*(?:category|tag|badge)[^"]*"[^>]*>([^<]+)</i);
    const category = catMatch ? catMatch[1].trim() : "";

    tools.push({
      name,
      url: `https://www.toolify.ai${path}`,
      category,
      rank: tools.length + 1,
      description,
    });
  }

  // Pattern 2: If Pattern 1 didn't find enough, try broader extraction
  if (tools.length < 5) {
    // Look for __NEXT_DATA__ or similar JSON data
    const nextDataMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (nextDataMatch) {
      try {
        const nextData = JSON.parse(nextDataMatch[1]);
        const props = nextData?.props?.pageProps;
        if (props) {
          // Try to find tools array in the page props
          const jsonStr = JSON.stringify(props);
          const toolMatches = jsonStr.match(/"name":"([^"]{2,60})"/g);
          if (toolMatches) {
            for (const m of toolMatches) {
              if (tools.length >= limit) break;
              const name = m.match(/"name":"([^"]+)"/)?.[1];
              if (name && !seen.has(name.toLowerCase())) {
                seen.add(name.toLowerCase());
                tools.push({
                  name,
                  url: `https://www.toolify.ai`,
                  category: "",
                  rank: tools.length + 1,
                  description: "",
                });
              }
            }
          }
        }
      } catch {
        // JSON parse failed, continue
      }
    }
  }

  console.log(`[Toolify] Parsed ${tools.length} AI tools`);
  return tools;
}

export async function collectAllToolify() {
  const tools = await collectToolify(30);
  return { tools };
}
