/**
 * HuggingFace Collector
 *
 * Collects trending models from HuggingFace.
 * Feeds Q7 (hottest models) and Q8 (open vs closed).
 */

import { fetchWithProxy } from "./fetch-with-proxy";

export interface HuggingFaceModel {
  modelId: string;
  downloads: number;
  likes: number;
  pipelineTag: string;
  tags: string[];
  lastModified: string;
}

/**
 * HF API sort options that work (as of 2026):
 *   likes7d, downloads, likes, lastModified, createdAt
 * The old "trending" sort was removed and returns 400.
 */
const HF_SORT_OPTIONS = [
  { sort: "likes7d", label: "7-day likes (trending proxy)" },
  { sort: "downloads", label: "downloads" },
];

export async function collectAllHuggingFace() {
  console.log("[HuggingFace] Collecting trending models...");

  // Try sort options in order until one works
  for (const { sort, label } of HF_SORT_OPTIONS) {
    try {
      const res = await fetchWithProxy(
        `https://huggingface.co/api/models?sort=${sort}&direction=-1&limit=30`,
        {
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(20000),
        }
      );

      if (!res.ok) {
        console.error(`[HuggingFace] HTTP ${res.status} for sort=${sort}`);
        continue;
      }

      const json = await res.json() as Array<{
        modelId?: string;
        id?: string;
        downloads?: number;
        likes?: number;
        pipeline_tag?: string;
        tags?: string[];
        lastModified?: string;
      }>;

      const models: HuggingFaceModel[] = (json || []).map((m) => ({
        modelId: m.modelId || m.id || "",
        downloads: m.downloads || 0,
        likes: m.likes || 0,
        pipelineTag: m.pipeline_tag || "",
        tags: m.tags || [],
        lastModified: m.lastModified || "",
      }));

      console.log(`[HuggingFace] Total: ${models.length} models (sorted by ${label})`);
      return { models };
    } catch (err) {
      console.error(
        `[HuggingFace] Failed (sort=${sort}):`,
        err instanceof Error ? err.message : err
      );
    }
  }

  console.error("[HuggingFace] All sort options failed");
  return { models: [] };
}
