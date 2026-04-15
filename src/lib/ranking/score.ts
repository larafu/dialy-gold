import { QuestionData, SectionKey, SignalScore } from "@/lib/types";

// ================================================================
// 排行榜打分算法 v2 — 问题感知版
// ================================================================
//
// v1 的问题（已修复）：
// 用通用关键词匹配所有问题，不理解每个问题的底层逻辑。
// Q4（吐槽帖）和 Q9（技术栈）用同一套蓝海关键词打分，毫无意义。
//
// v2 的做法：
// 每个问题有自己的 Profile — 维度权重 + 专属信号词。
// Q4 的蓝海分取决于"被吐槽的是不是大厂"（大厂被骂=替代机会）；
// Q3 的蓝海分取决于"有没有商业化"（star多+没商业化=蓝海铁证）。
//
// 来源：20-questions-logic.md + 刘小排方法论
// "每个数据点都是石头，但每块石头的含金量检测方法不同"

// ---- Types ----

export interface DimensionScore {
  key: DimensionKey;
  label: string;
  score: number; // 0-20
  comment: string;
}

export type DimensionKey =
  | "demandReality"
  | "blueOcean"
  | "executability"
  | "marketSize"
  | "skinInTheGame";

export interface RankingScore {
  composite: number; // 0-100
  tier: Tier;
  tierComment: string;
  dimensions: DimensionScore[];
}

export interface RankedQuestion {
  question: QuestionData;
  rank: number;
  score: RankingScore;
}

export type Tier = "gold" | "worth" | "wait" | "insufficient";

// ---- Tier thresholds ----

const TIERS: { min: number; tier: Tier; comment: string }[] = [
  { min: 70, tier: "gold", comment: "翻到金子了" },
  { min: 50, tier: "worth", comment: "值得翻翻看" },
  { min: 30, tier: "wait", comment: "先放着，观望" },
  { min: 0, tier: "insufficient", comment: "数据不够，不瞎猜" },
];

function getTier(score: number): { tier: Tier; comment: string } {
  for (const t of TIERS) {
    if (score >= t.min) return { tier: t.tier, comment: t.comment };
  }
  return TIERS[TIERS.length - 1];
}

// ================================================================
// 20 Questions Profile Map
// ================================================================
//
// 每个问题有自己的底层逻辑和信号类型：
// - Q1 看 Show HN 评论比（跨平台验证）
// - Q3 看 star 加速度（蓝海检测）
// - Q4 看投诉关键词密度（痛点真实性）
// - Q15 是预警不是机会（所有维度权重都低）
// - Q17 的核心就是可执行性（exec 权重 1.5）
//
// 维度权重说明：
// 1.0 = 这个问题天然能回答这个维度
// 0.3 = 这个问题跟这个维度关系不大
// 1.5 = 这个问题的核心就是回答这个维度

interface QProfile {
  d: number; // demandReality — 问题是真的吗
  o: number; // blueOcean — 有没有哈尔滨程序员
  e: number; // executability — 2小时能动手吗
  m: number; // marketSize — 市场够大吗
  s: number; // skinInTheGame — 你自己会掏钱吗
  strong: string[]; // 该问题特有的强信号词
  weak: string[]; // 该问题特有的弱信号词
}

const Q: Record<string, QProfile> = {
  // ---- Discovery: 发现机会 ----

  // Q1: Show HN 上有没有 solo founder 进首页？
  // 底层逻辑：找"哈尔滨程序员"——产品粗糙但上了首页=需求真实
  // 关键信号：Show HN 分数 + 评论数 + 是否同时出现在 PH/TAIFT
  q1: {
    d: 1.2, o: 1.3, e: 0.7, m: 0.6, s: 0.8,
    strong: [
      "首页", "front page", "solo", "评论", "comments",
      "show hn", "分", "points", "独立开发",
    ],
    weak: ["没有发现", "无法确认", "数据不足"],
  },

  // Q2: Google Trends 上哪些 "how to" 搜索在异常上升？
  // 底层逻辑："how to X" 搜索上升 = 有人在主动找解决方案 = 需求正在形成
  // fallback 逻辑：HN 高分帖的主题领先搜索趋势 1-2 周
  q2: {
    d: 1.2, o: 0.5, e: 0.4, m: 1.0, s: 0.5,
    strong: [
      "上升", "rising", "增长", "growth", "how to",
      "搜索量", "异常", "趋势",
    ],
    weak: ["下降", "declining", "没有明显", "无法获取"],
  },

  // Q3: GitHub 上 star 暴涨但没商业化的开源项目？
  // 底层逻辑：star暴涨+没商业化 = 需求真实+竞争为零 = 蓝海
  // 核心 insight："不要从零做新工具，给已有爆款做增强插件"——守破离的"破"
  q3: {
    d: 1.0, o: 1.5, e: 0.7, m: 1.0, s: 0.8,
    strong: [
      "没有商业化", "开源", "star", "增长", "plugin",
      "增强", "暴涨", "商业化空白",
    ],
    weak: ["已有商业版", "竞品众多", "大厂在做"],
  },

  // Q4: HN 上讨论最激烈的吐槽帖？
  // 底层逻辑：抱怨 = 痛点 = 机会。评论越多越激烈，痛点越真实
  // 关键信号：controversy = 评论比x10 + 投诉关键词x20 + descendants
  q4: {
    d: 1.4, o: 0.8, e: 0.7, m: 0.8, s: 1.2,
    strong: [
      "抱怨", "吐槽", "broken", "expensive", "frustrating",
      "痛点", "争议", "评论", "controversy",
    ],
    weak: ["满意", "好评", "没有争议"],
  },

  // Q20: Product Hunt 上哪些产品和开发者工具重叠？
  // 底层逻辑：PH x GitHub x HN 三平台交叉 = 竞合关系 + 定价锚点
  // 核心 insight："发布渠道比产品本身更重要"
  q20: {
    d: 1.1, o: 0.7, e: 0.7, m: 1.0, s: 0.7,
    strong: [
      "交叉", "验证", "定价", "竞合", "多平台",
      "重叠", "跨平台",
    ],
    weak: ["没有交叉", "不重叠", "数据不足"],
  },

  // ---- Tech: 技术选型 ----

  // Q5: 大公司关闭或降级产品/API？
  // 底层逻辑：大厂关闭 = 用户被迫迁移 = 替代方案的窗口期
  // 真正的金子在评论里——用户分享的替代方案
  q5: {
    d: 1.3, o: 1.2, e: 1.0, m: 0.8, s: 0.7,
    strong: [
      "关闭", "shutdown", "deprecat", "迁移",
      "替代方案", "sunset", "alternative", "封禁",
    ],
    weak: ["暂时", "可能", "未确认", "没有发现"],
  },

  // Q6: GitHub Trending 增长最快的开发者工具？
  // 底层逻辑：开发者工具的增长速度 = 技术栈的风向标
  q6: {
    d: 0.8, o: 0.6, e: 0.5, m: 1.2, s: 0.5,
    strong: [
      "增长最快", "stars", "开发者工具", "cli",
      "framework", "sdk", "trending",
    ],
    weak: ["下降", "归档", "不活跃"],
  },

  // Q7: HuggingFace 最热模型 -> 能做什么消费级产品？
  // 底层逻辑：大多数人追 chatbot，被低估的方向更有机会
  q7: {
    d: 0.6, o: 0.9, e: 0.4, m: 0.8, s: 0.5,
    strong: [
      "消费级", "产品化", "商业价值", "被低估",
      "likes", "niche", "时间序列",
    ],
    weak: ["chatbot", "已有大量", "主流方向"],
  },

  // Q8: 开源 AI 模型跑分超过闭源？成本意味什么？
  // 底层逻辑：开源追上闭源 = 成本下降 = 独立开发者的成本窗口
  // 关注"整个开源 agent stack 的成熟度"，不是单一模型跑分
  q8: {
    d: 0.5, o: 0.5, e: 0.5, m: 1.0, s: 0.5,
    strong: [
      "超过", "beats", "成本", "cost", "开源",
      "追上", "outperform", "agent stack",
    ],
    weak: ["差距", "落后", "不如"],
  },

  // Q9: Show HN 热门项目的技术栈？新兴组合？
  // 底层逻辑：什么技术栈在被验证 = 下一个周期的主流
  q9: {
    d: 0.4, o: 0.3, e: 0.6, m: 0.4, s: 0.3,
    strong: ["typescript", "rust", "新兴组合", "验证", "技术栈"],
    weak: [],
  },

  // ---- Competitive: 竞争情报 ----

  // Q10: 独立开发者公开分享营收数据？
  // 底层逻辑：营收数据 = 市场真实大小的证据。"反向营收"（成本分享）同样有价值
  q10: {
    d: 1.3, o: 0.7, e: 0.6, m: 1.3, s: 1.2,
    strong: [
      "mrr", "arr", "收入", "revenue", "付费",
      "pricing", "营收", "bootstrap", "indie",
    ],
    weak: ["亏损", "不赚钱", "没有发现"],
  },

  // Q11: GitHub 老项目突然复活？什么事件触发的？
  // 底层逻辑：老项目复活 = 叙事换了 + 产品没变 = rebrand 策略可复用
  q11: {
    d: 0.9, o: 1.2, e: 0.7, m: 0.7, s: 0.6,
    strong: [
      "复活", "暴涨", "改名", "rebrand",
      "重新关注", "突然", "reposition",
    ],
    weak: ["稳定", "没有明显", "正常波动"],
  },

  // Q12: "XX is dead" / "switched from XX" 迁移到哪里？
  // 底层逻辑：迁移 = 替代品的窗口期。评论量大 = 迁移窗口大
  // 核心 insight：每次大迁移都伴随争议，但争议本身就是流量
  q12: {
    d: 1.3, o: 1.2, e: 1.0, m: 1.0, s: 0.9,
    strong: [
      "switched", "迁移", "替代", "离开",
      "is dead", "alternative", "moving", "quit",
    ],
    weak: ["没有发现", "稳定", "没有迁移"],
  },

  // ---- Trends: 趋势判断 ----

  // Q13: 本周出现频率最高的技术关键词？
  // 底层逻辑：关键词频率 = 注意力分配。跨多数据源出现 = 真趋势
  q13: {
    d: 0.5, o: 0.3, e: 0.3, m: 0.8, s: 0.3,
    strong: ["跨平台", "密度最高", "出现频率", "多数据源"],
    weak: [],
  },

  // Q14: VC/YC 在密集讨论什么？独立开发者怎么切入？
  // 底层逻辑：VC 砸钱 = 基础设施在建 -> 独立开发者在生态里找小角度
  // 刘小排映射："农村包围城市"——大厂做平台，你做插件
  q14: {
    d: 0.7, o: 0.8, e: 0.7, m: 1.0, s: 0.6,
    strong: [
      "yc", "funding", "独立开发者", "小角度",
      "插件", "生态", "切入", "batch",
    ],
    weak: ["红海", "巨头垄断", "烧钱"],
  },

  // Q15: 哪些 AI 搜索词在持续下降？
  // 底层逻辑：下降 = 退潮 = 警告信号，不是机会
  // NOTE: 这个问题本质上是预警，不是发现机会，所有维度权重都低
  q15: {
    d: 0.3, o: 0.2, e: 0.2, m: 0.3, s: 0.2,
    strong: ["持续下降", "消失", "被替代", "退潮", "declining"],
    weak: ["回升", "稳定"],
  },

  // Q16: 中国和海外的温差？
  // 底层逻辑：信息差 = 套利机会。一个市场热但另一个市场冷 = 搬运机会
  q16: {
    d: 0.8, o: 1.2, e: 0.8, m: 1.0, s: 0.7,
    strong: [
      "温差", "信息差", "套利", "两个市场",
      "差异", "v2ex", "海外",
    ],
    weak: ["相同", "没有差异", "趋势一致"],
  },

  // ---- Action: 行动触发 ----

  // Q17: 今天只有 2 小时，基于数据应该做什么？
  // 底层逻辑：刘小排的"2小时验证"——综合所有信号给出一个最具体的行动
  // 输出格式：依据(3个数据点) + 具体做什么(4个步骤) + 变现路径 + 可行性判断
  q17: {
    d: 0.8, o: 0.7, e: 1.5, m: 0.7, s: 1.2,
    strong: [
      "具体步骤", "变现", "mvp", "2小时", "做什么",
      "依据", "数据点", "可行性", "行动",
    ],
    weak: ["不确定", "数据不够", "无法判断"],
  },

  // Q18: 适合做"周末项目"验证的 idea？
  // 底层逻辑：每个数据源出一个 idea = 5 个具体选项
  // 输出格式：灵感来源 + 具体描述 + 变现方式（免费 + Pro 定价）
  q18: {
    d: 0.7, o: 0.7, e: 1.4, m: 0.6, s: 1.0,
    strong: [
      "idea", "具体描述", "变现方式", "免费",
      "pro", "周末", "灵感来源", "验证",
    ],
    weak: ["不确定", "缺乏数据"],
  },

  // Q19: 今天最反直觉的发现？
  // 底层逻辑：异常值思维——火得出乎意料或冷得出乎意料的东西
  // 非技术帖>200分，非代码仓>1000stars/天，低分 Show HN，平台差异
  q19: {
    d: 0.8, o: 1.3, e: 0.5, m: 0.7, s: 0.8,
    strong: [
      "反直觉", "出乎意料", "火得", "冷得",
      "异常", "不成比例", "意外", "没想到",
    ],
    weak: ["正常", "预期之中"],
  },
};

// 兜底 profile：遇到未知 questionKey 时使用
const DEFAULT_Q: QProfile = {
  d: 0.7, o: 0.7, e: 0.7, m: 0.7, s: 0.7,
  strong: [],
  weak: [],
};

// ---- Helpers ----

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function countMatches(text: string, words: string[]): number {
  const lower = text.toLowerCase();
  return words.reduce((acc, w) => acc + (lower.includes(w.toLowerCase()) ? 1 : 0), 0);
}

function fullText(q: QuestionData): string {
  return `${q.questionTitle} ${q.answerMd} ${q.takeawayMd}`;
}

// ---- Raw signal scoring ----

const SIGNAL_BASE: Record<SignalScore, number> = { 0: 0, 1: 5, 2: 12, 3: 18 };

/**
 * 计算原始机会信号强度
 *
 * 三层叠加：
 * 1. signalScore（数据源可用性）→ 基础分 0/5/12/18
 * 2. 问题专属关键词命中（该问题的底层逻辑信号）→ -4 ~ +6
 * 3. 内容质量（答案长度=证据丰富度）→ -1 ~ +2
 *
 * 结果范围：0-24
 */
function computeRawSignal(q: QuestionData): number {
  const profile = Q[q.questionKey] ?? DEFAULT_Q;
  const text = fullText(q);

  // Layer 1: signalScore base
  let raw = SIGNAL_BASE[q.signalScore];

  // Layer 2: question-specific content signals
  const strongHits = countMatches(text, profile.strong);
  const weakHits = countMatches(text, profile.weak);
  raw += clamp(strongHits * 1.5 - weakHits * 2.5, -4, 6);

  // Layer 3: content quality — longer answer = more evidence
  if (q.answerMd.length > 1500) raw += 2;
  else if (q.answerMd.length > 800) raw += 1;
  else if (q.answerMd.length < 200) raw -= 1;

  return clamp(raw, 0, 24);
}

// ---- Dimension scoring ----

const DIM_LABELS: Record<DimensionKey, string> = {
  demandReality: "问题是真的吗",
  blueOcean: "有没有哈尔滨程序员",
  executability: "2小时能动手吗",
  marketSize: "市场够大吗",
  skinInTheGame: "你自己会掏钱吗",
};

const DIM_WEIGHT_KEYS: Record<DimensionKey, keyof QProfile> = {
  demandReality: "d",
  blueOcean: "o",
  executability: "e",
  marketSize: "m",
  skinInTheGame: "s",
};

/**
 * 单维度打分
 *
 * score = raw * 问题维度权重 + 维度专属加分
 *
 * 维度专属加分（不分问题，通用）：
 * - demandReality: 数据源数量 bonus（多源=多证据）
 * - executability: 编号步骤 bonus + action section bonus
 * - marketSize: 大数字出现次数 bonus（stars/votes/downloads）
 * - skinInTheGame: takeaway 简洁度 bonus（短且有力=信心足）
 */
function scoreDimension(
  raw: number,
  dimKey: DimensionKey,
  q: QuestionData
): DimensionScore {
  const profile = Q[q.questionKey] ?? DEFAULT_Q;
  const weightKey = DIM_WEIGHT_KEYS[dimKey];
  const weight = profile[weightKey] as number;

  let score = Math.round(raw * weight);

  // Dimension-specific universal bonuses
  const text = fullText(q);

  if (dimKey === "demandReality") {
    // 多数据源 = 多重证据（跨平台验证 Q1/Q3/Q20 的核心逻辑）
    score += Math.min(q.sourceLabels.length, 3);
  }

  if (dimKey === "executability") {
    // 有编号步骤 = 有具体行动计划
    if (/\d+[.、)]\s/.test(q.answerMd)) score += 2;
    // action section 天然可执行（Q17/Q18/Q19）
    if (q.sectionKey === "action") score += 2;
  }

  if (dimKey === "marketSize") {
    // 大数字 = 量化市场证据（stars/votes/downloads/revenue）
    const numbers = text.match(/[\d,]+(?:\.\d+)?(?:\s*[kKmMbB])?/g) || [];
    const bigNums = numbers.filter((n) => {
      const c = n.replace(/,/g, "").toLowerCase();
      return (
        c.endsWith("b") ||
        c.endsWith("m") ||
        (c.endsWith("k") && parseFloat(c) > 10) ||
        parseFloat(c) > 10000
      );
    });
    score += Math.min(bigNums.length, 3);
  }

  if (dimKey === "skinInTheGame") {
    // takeaway 短且有力 = 对判断有信心
    const tkLen = q.takeawayMd.length;
    if (tkLen > 20 && tkLen < 200) score += 2;
    else if (tkLen >= 200 && tkLen < 500) score += 1;
  }

  score = clamp(score, 0, 20);

  return {
    key: dimKey,
    label: DIM_LABELS[dimKey],
    score,
    comment: getDimensionComment(dimKey, score, q),
  };
}

// ---- Comments (刘小排口吻，每条有出处) ----

function getDimensionComment(
  dimKey: DimensionKey,
  score: number,
  q: QuestionData
): string {
  const srcCount = q.sourceLabels.length;

  switch (dimKey) {
    case "demandReality":
      // 刘小排："先有用户，再做产品"
      // 来源：方法论-第一性原理，需求倒做填空题
      if (score >= 15)
        return `${srcCount}个数据源都在说同一件事——需求是真的`;
      if (score >= 10)
        return `${srcCount}个源有交叉验证，方向对了，再找一个就确定`;
      if (score >= 5)
        return "只有一个源在说，还不够——你见过那个真实的用户吗";
      return "没翻到靠谱数据，不瞎猜";

    case "blueOcean":
      // 刘小排："找到小米加步枪就赚到钱的人 = 蓝海存在证据"
      // 来源：方法论-翻石头哲学，"哈尔滨程序员"概念
      if (score >= 15)
        return "哈尔滨程序员的味道——产品粗糙但有人用，你进去就能赢";
      if (score >= 10)
        return "竞争不算激烈，但也不算空白，得找差异化切入";
      if (score >= 5)
        return "有人在做了，别硬抢——找那个'破'的人在哪";
      return "巨头扎堆的红海，独立开发者别去送人头";

    case "executability":
      // 刘小排："花2小时验证比想2天靠谱得多"
      // 来源：方法论-数量游戏，Pieter Levels 5%成功率理论
      if (score >= 15)
        return "周末就能搞出MVP——花2小时验比想2天靠谱";
      if (score >= 10)
        return "行动路径清晰，有步骤可以跟着做";
      if (score >= 5)
        return "方向有了，但'最小版本是什么'还没想清楚";
      return "更像分析报告，不像行动计划——先想清楚第一步";

    case "marketSize":
      // 刘小排："多少人有这个问题 x 愿意付多少钱 = 市场大小，量级对就行"
      // 来源：方法论-TAM快速估算
      if (score >= 15)
        return "数据撑得住——多平台有量，不是自嗨";
      if (score >= 10)
        return "有一定规模，$10/月x1万人级别，值得验";
      if (score >= 5)
        return "小众市场，够养活solo开发者就行";
      return "量级看不清，数据还不够判断";

    case "skinInTheGame":
      // 刘小排："别问你觉得好不好，问你买不买"
      // 来源：方法论-Skin in the Game
      if (score >= 15)
        return "问自己你买不买——会。这是真需求";
      if (score >= 10)
        return "有可能掏钱，但得看最小版本长什么样";
      if (score >= 5)
        return "你自己都犹豫，别急着推给别人";
      return "连自己都说服不了，先放一放";

    default:
      return "";
  }
}

// ---- Public API ----

export function computeRankingScore(q: QuestionData): RankingScore {
  const raw = computeRawSignal(q);

  const dimensions: DimensionScore[] = [
    scoreDimension(raw, "demandReality", q),
    scoreDimension(raw, "blueOcean", q),
    scoreDimension(raw, "executability", q),
    scoreDimension(raw, "marketSize", q),
    scoreDimension(raw, "skinInTheGame", q),
  ];

  const composite = dimensions.reduce((sum, d) => sum + d.score, 0);
  const { tier, comment } = getTier(composite);

  return { composite, tier, tierComment: comment, dimensions };
}

export function rankQuestions(questions: QuestionData[]): RankedQuestion[] {
  const scored = questions.map((q) => ({
    question: q,
    score: computeRankingScore(q),
  }));

  scored.sort((a, b) => {
    // Primary: composite desc
    if (b.score.composite !== a.score.composite)
      return b.score.composite - a.score.composite;
    // Tiebreak: signalScore desc
    if (b.question.signalScore !== a.question.signalScore)
      return b.question.signalScore - a.question.signalScore;
    // Tiebreak: sortOrder asc
    return a.question.sortOrder - b.question.sortOrder;
  });

  return scored.map((s, i) => ({ ...s, rank: i + 1 }));
}
