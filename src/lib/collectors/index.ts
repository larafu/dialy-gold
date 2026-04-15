export { collectAllHN } from "./hn";
export { collectAllGitHub } from "./github";
export { collectAllProductHunt } from "./producthunt";
export { collectAllGoogleTrends } from "./google-trends";
export { collectAllToolify } from "./toolify";
export { collectAllTAIFT } from "./theresanaiforthat";
export { collectAllReddit } from "./reddit";
export { collectAllV2EX } from "./v2ex";
export { collectAllHuggingFace } from "./huggingface";

export interface CollectedData {
  hn: Awaited<ReturnType<typeof import("./hn").collectAllHN>>;
  github: Awaited<ReturnType<typeof import("./github").collectAllGitHub>>;
  producthunt: Awaited<
    ReturnType<typeof import("./producthunt").collectAllProductHunt>
  >;
  googleTrends: Awaited<
    ReturnType<typeof import("./google-trends").collectAllGoogleTrends>
  >;
  toolify: Awaited<
    ReturnType<typeof import("./toolify").collectAllToolify>
  >;
  taift: Awaited<
    ReturnType<typeof import("./theresanaiforthat").collectAllTAIFT>
  >;
  reddit: Awaited<ReturnType<typeof import("./reddit").collectAllReddit>>;
  v2ex: Awaited<ReturnType<typeof import("./v2ex").collectAllV2EX>>;
  huggingface: Awaited<
    ReturnType<typeof import("./huggingface").collectAllHuggingFace>
  >;
}
