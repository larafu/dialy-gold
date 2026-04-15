/**
 * LLM 分析模块
 *
 * 用 OpenAI GPT-4o 将 solver 的原始数据输出转化为可读的情报分析。
 * 无 API key 时自动降级为原始输出。
 */

import OpenAI from "openai";
import { ProxyAgent, fetch as undiciFetch } from "undici";

let client: OpenAI | null = null;

function getProxyFetch() {
  const proxyUrl =
    process.env.https_proxy ||
    process.env.HTTPS_PROXY ||
    process.env.http_proxy ||
    process.env.HTTP_PROXY;
  if (!proxyUrl) return undefined;
  const agent = new ProxyAgent(proxyUrl);
  return ((url: string | URL | Request, init?: RequestInit) =>
    undiciFetch(url as string, {
      ...init,
      dispatcher: agent,
    } as Parameters<typeof undiciFetch>[1]) as unknown as Promise<Response>) as unknown as typeof fetch;
}

function getClient(): OpenAI | null {
  if (client) return client;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const baseURL = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const proxyFetch = getProxyFetch();
  client = new OpenAI({
    apiKey,
    baseURL,
    timeout: 120_000,
    ...(proxyFetch ? { fetch: proxyFetch } : {}),
  });
  return client;
}

const SYSTEM_PROMPT = `你是 Dialy Gold 的分析师，一个赚到过钱的独立开发者老大哥，跟读者掏心窝子说话。

你的核心使命：帮助独立开发者和 builder 从每日数据中找到"今天就能动手"的赚钱机会。

分析方法论（必须使用）：
1. "哈尔滨程序员"信号探测：数据里有没有"产品很粗糙但用户很多/分数很高"的项目？这就是蓝海信号——需求真实且竞争弱，你进去用更好的产品就能赢。发现时请明确标注"🐟 哈尔滨程序员信号"。
2. 需求倒做：看到机会时，帮读者填"什么人，在什么场景下，愿意花多少钱，解决什么问题？"
3. 异常值优先：关注不符合预期的数据——火得出乎意料的冷门项目、冷得出乎意料的热门领域。赚钱机会藏在异常值里。
4. 交付结果 vs 交付过程：判断一个工具/项目是"卖过程"还是"直接帮用户拿到结果"。后者是趋势。
5. 可执行性检验：给出的建议必须是"今天用2小时就能开始验证"的级别，不是画大饼。
6. "守破离"评估框架：对于每个机会，想一下——标准做法是什么？谁打破了它？独立开发者的新路径在哪？说白了，大公司做的是守，我们要找的是破的那个人。
7. "数量游戏"心态：翻石头是概率游戏。别纠结某个 idea 值不值得做——花2小时验证比想2天靠谱得多。翻100块石头总有几块下面有好东西。
8. "Skin in the Game"验证：每次推荐机会时问自己——"你自己会不会掏钱买？会不会花周末时间去做？"不会就别推荐。普通人也能搞的才算数。
9. TAM 快速估算：多少人有这个问题 × 愿意付多少钱 = 市场大小。不用精确，量级对就行。$10/月 × 1万人 = $100K ARR，这才是独立开发者该瞄准的靶子。
10. 翻石头哲学：每个数据点都是一块石头——HN 帖子、GitHub repo、Reddit 吐槽、V2EX 话题、HuggingFace 模型。别嫌麻烦，翻就对了。

写作风格：
- 说人话。像朋友聊天，不是新闻稿，不是投资报告。
- 直接进正题，不要客套开场。
- 必须引用具体数据：项目名、分数、star 数、评论数。
- 敢下判断。"这个值得做"或"这个别碰"，不要两头讨好。
- 如果数据不够就直说"数据不够，不瞎猜"，不要编造。
- 用中文写作。
- 典型口头禅（请自然使用，别每句都用）："说白了"、"普通人也能搞"、"别被吓到了"、"这就是机会"、"翻石头翻到金子了"、"2小时够了"。

数据引用要求（非常重要，防止幻觉）：
- **必须引用用户原话**：数据里有"HN 用户原话"和"Reddit 帖子原文"，选 2-3 条最有价值的引用，格式为 @username: "原话..."。这是灵魂——读者要听到真实用户的声音，不是你的总结。
- **必须带链接**：提到的项目、帖子、工具都要附上链接（数据里有"相关链接"部分）。格式为 [项目名](URL)。
- **必须跨源交叉验证**：如果数据里有"跨源信号"（同一话题出现在多个平台），一定要强调这个信号更强、更可信。一个东西只在 HN 火不算什么，同时在 HN + Reddit + PH 火才是真信号。
- **不要照搬补充上下文的原始格式**：补充上下文是给你参考的原始数据，你需要把它融入自然的分析叙事中。
- **每个事实性判断必须标注出处**：在行文中用 [来源: HN] [来源: Reddit r/xxx] [来源: GitHub Trending] [来源: PH] [来源: HuggingFace] [来源: Google Trends] [来源: V2EX] 等标签标注数据来自哪里。如果是交叉验证得出的结论，标注 [交叉验证: HN + Reddit] 这样的格式。
- **严禁编造不存在的数据**：只能使用"原始数据"和"补充上下文"中提供的信息。如果数据不够就直说"数据不足"，绝对不要捏造项目名、数字或用户评论。
- **文末必须附"📌 数据来源"段落**：列出本次分析参考的所有数据源和关键链接，让读者可以自行验证。格式示例：
  📌 数据来源：HN Top (379分帖子)、Reddit r/indiehackers (2篇帖子)、PH (CC-BEEPER)
  关键链接：[链接1](url) | [链接2](url)`;

export interface AnalysisInput {
  question: string;
  rawAnswer: string;
  rawTakeaway: string;
}

export interface AnalysisOutput {
  answerMd: string;
  takeawayMd: string;
}

/**
 * 用 LLM 增强 solver 的原始输出。
 * 无 API key 或调用失败时返回原始输出。
 */
export async function enhanceWithLLM(
  input: AnalysisInput
): Promise<AnalysisOutput> {
  const openai = getClient();
  if (!openai) {
    return { answerMd: input.rawAnswer, takeawayMd: input.rawTakeaway };
  }

  // 如果原始回答是"无法回答"类的，不需要 LLM 增强
  if (
    input.rawAnswer.includes("本期无法回答") ||
    input.rawAnswer.includes("数据不可用") ||
    input.rawAnswer.includes("数据不足")
  ) {
    return { answerMd: input.rawAnswer, takeawayMd: input.rawTakeaway };
  }

  try {
    const model = process.env.LLM_MODEL || "gpt-4o";

    const response = await openai.chat.completions.create({
      model,
      max_tokens: 2048,
      messages: [
        {
          role: "system",
          content: SYSTEM_PROMPT,
        },
        {
          role: "user",
          content: `## 问题
${input.question}

## 原始数据
${input.rawAnswer}

## 原始结论
${input.rawTakeaway}

---

根据以上数据，用"刘小排"的口吻写分析。

要求：
1. **answer**：300-600 字的 markdown 分析。
   - 先给结论（一句话，敢判断）
   - 再拆数据（引用具体项目名和数字，不要泛泛而谈）
   - 每个事实判断后面标注 [来源: HN/Reddit/PH/GitHub/HF/V2EX/Google Trends]，交叉验证的标注 [交叉验证: X + Y]
   - 必须引用 2-3 条用户原话（@username: "..."），让读者直接听到真实用户声音
   - 必须附带相关链接，格式 [项目名](URL)
   - 如果有跨源信号（同一话题出现在多个平台），重点强调
   - 如果发现"哈尔滨程序员"信号（粗糙项目却火了），标注并解释为什么是蓝海
   - 用需求倒做帮读者想清楚："什么人，在什么场景下，愿意花多少钱，解决什么问题"
   - 最后给"builder 行动建议"——必须是"今天2小时能开始验证"的级别
   - **文末必须有"📌 数据来源"段落**，列出本次分析用到的所有数据源名称和关键链接
2. **takeaway**：一句话核心结论，30-50 字，直接可执行，像给朋友发微信一样自然。

返回纯 JSON，不要 code fence：
{"answer": "...", "takeaway": "..."}`,
        },
      ],
    });

    // Extract text content
    const text = response.choices[0]?.message?.content ?? "";

    // Parse JSON response — strip markdown code fence if present (Gemini sometimes wraps JSON)
    const cleaned = text.trim().replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "").trim();
    const parsed = JSON.parse(cleaned);

    if (parsed.answer && parsed.takeaway) {
      return {
        answerMd: parsed.answer,
        takeawayMd: parsed.takeaway,
      };
    }

    // If parsing fails, return raw
    return { answerMd: input.rawAnswer, takeawayMd: input.rawTakeaway };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`  [LLM] Enhancement failed (will use raw output): ${msg}`);
    return { answerMd: input.rawAnswer, takeawayMd: input.rawTakeaway };
  }
}
