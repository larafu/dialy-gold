/**
 * There's An AI For That (TAIFT) Collector
 *
 * Scrapes the newest AI products from theresanaiforthat.com
 * to discover new entrants in the AI tools space.
 * Complements Product Hunt for AI-vertical coverage.
 */

import { fetchWithProxy } from "./fetch-with-proxy";

export interface TAIFTItem {
  name: string;
  url: string;
  description: string;
  category: string;
  saves: number;
}

const TAIFT_URL = "https://theresanaiforthat.com/new/";

/**
 * Scrape theresanaiforthat.com/new/ for latest AI tools.
 */
export async function collectTAIFT(limit = 30): Promise<TAIFTItem[]> {
  try {
    console.log("[TAIFT] Fetching new AI tools...");

    let res: Response;
    try {
      res = await fetchWithProxy(TAIFT_URL, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: AbortSignal.timeout(15000),
      });
    } catch (proxyErr) {
      const msg = proxyErr instanceof Error ? proxyErr.message : "";
      if (msg.includes("fetch failed") || msg.includes("ECONNRESET")) {
        console.log("[TAIFT] Proxy failed, trying direct fetch...");
        res = await fetch(TAIFT_URL, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml",
            "Accept-Language": "en-US,en;q=0.9",
          },
          signal: AbortSignal.timeout(15000),
        });
      } else {
        throw proxyErr;
      }
    }

    if (!res.ok) {
      console.error(`[TAIFT] HTTP ${res.status} (likely Cloudflare protection)`);
      return [];
    }

    const html = await res.text();
    return parseTAIFTHTML(html, limit);
  } catch (err) {
    console.error("[TAIFT] Failed:", err);
    return [];
  }
}

/**
 * Parse TAIFT HTML to extract tool listings.
 */
function parseTAIFTHTML(html: string, limit: number): TAIFTItem[] {
  const tools: TAIFTItem[] = [];
  const seen = new Set<string>();

  // TAIFT lists tools with name, description, and save count.
  // Pattern: tool cards with links to /ai/tool-name/

  // Try to extract from structured HTML
  // Look for tool links like <a href="/ai/tool-name/">Tool Name</a>
  const toolLinkRegex = /<a[^>]*href="(\/ai\/[^"]+\/?)"[^>]*>([^<]+)<\/a>/gi;
  let match;

  while ((match = toolLinkRegex.exec(html)) !== null && tools.length < limit) {
    const path = match[1];
    const name = match[2].trim();

    // Skip navigation items, duplicates, and very short names
    if (!name || name.length < 2 || name.length > 100 || seen.has(name.toLowerCase())) continue;
    // Skip generic navigation text
    if (/^(home|about|contact|login|sign|search|more|view|see)/i.test(name)) continue;
    seen.add(name.toLowerCase());

    // Try to find description near this link
    const linkPos = match.index;
    const surrounding = html.slice(linkPos, linkPos + 800);

    // Look for description
    const descMatch = surrounding.match(/<p[^>]*>([^<]{10,300})<\/p>/i)
      || surrounding.match(/<div[^>]*class="[^"]*desc[^"]*"[^>]*>([^<]{10,300})<\/div>/i)
      || surrounding.match(/<span[^>]*class="[^"]*desc[^"]*"[^>]*>([^<]{10,300})<\/span>/i);
    const description = descMatch ? descMatch[1].trim() : "";

    // Try to find category/tag
    const catMatch = surrounding.match(/class="[^"]*(?:category|tag|badge)[^"]*"[^>]*>([^<]+)</i);
    const category = catMatch ? catMatch[1].trim() : "";

    // Try to find save count
    const savesMatch = surrounding.match(/(\d[\d,]*)\s*(?:save|saved|bookmark)/i)
      || surrounding.match(/save[^<]*?(\d[\d,]*)/i);
    const saves = savesMatch ? parseInt(savesMatch[1].replace(/,/g, "")) : 0;

    tools.push({
      name,
      url: `https://theresanaiforthat.com${path}`,
      description,
      category,
      saves,
    });
  }

  // Fallback: try JSON data if HTML scraping didn't yield enough
  if (tools.length < 5) {
    const jsonMatch = html.match(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/);
    if (jsonMatch) {
      try {
        const jsonData = JSON.parse(jsonMatch[1]);
        const jsonStr = JSON.stringify(jsonData);
        const nameMatches = jsonStr.match(/"name":"([^"]{2,60})"/g);
        if (nameMatches) {
          for (const m of nameMatches) {
            if (tools.length >= limit) break;
            const name = m.match(/"name":"([^"]+)"/)?.[1];
            if (name && !seen.has(name.toLowerCase())) {
              seen.add(name.toLowerCase());
              tools.push({
                name,
                url: "https://theresanaiforthat.com",
                description: "",
                category: "",
                saves: 0,
              });
            }
          }
        }
      } catch {
        // JSON parse failed
      }
    }
  }

  console.log(`[TAIFT] Parsed ${tools.length} AI tools`);
  return tools;
}

export async function collectAllTAIFT() {
  const tools = await collectTAIFT(30);
  return { tools };
}
