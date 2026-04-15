export type SectionKey = "discovery" | "tech" | "competitive" | "trends" | "action";

export type SignalScore = 0 | 1 | 2 | 3;

export const SIGNAL_LABELS: Record<SignalScore, string> = {
  0: "⚪",
  1: "🟢",
  2: "🟢🟢",
  3: "🟢🟢🟢",
};

export interface ReportData {
  id: string;
  reportDate: string;
  title: string;
  summary: string;
  createdAt: string;
  questions: QuestionData[];
  homepageCards: HomepageCardData[];
}

export interface QuestionData {
  id: string;
  questionKey: string;
  sectionKey: SectionKey;
  questionTitle: string;
  signalScore: SignalScore;
  signalLabel: string;
  sourceLabels: string[];
  answerMd: string;
  takeawayMd: string;
  sortOrder: number;
}

export interface HomepageCardData {
  id: string;
  cardType: "hero" | "secondary";
  questionKey: string;
  title: string;
  blurb: string;
  href: string;
  sortOrder: number;
}

export const SECTIONS: Record<SectionKey, { label: string; labelEn: string }> = {
  discovery: { label: "发现机会", labelEn: "Discovery" },
  tech: { label: "技术选型", labelEn: "Tech" },
  competitive: { label: "竞争情报", labelEn: "Competitive" },
  trends: { label: "趋势判断", labelEn: "Trends" },
  action: { label: "行动触发", labelEn: "Action" },
};

export const QUESTION_META: Record<string, { section: SectionKey; title: string; cardLabel?: string }> = {
  // --- Discovery ---
  q1: {
    section: "discovery",
    title: "今天 Show HN 上有没有 solo founder 做的产品进了首页？",
  },
  q2: {
    section: "discovery",
    title: "这周 Google Trends 上哪些 \"how to\" 或 \"best tool for\" 类搜索词在异常上升？",
  },
  q3: {
    section: "discovery",
    title: "最近有没有 GitHub 上 star 增长极快但还没有商业化版本的开源项目？",
    cardLabel: "今日最佳机会",
  },
  q4: {
    section: "discovery",
    title: "今天 HN 上讨论最激烈的「吐槽现有工具」的帖子是什么？",
  },

  // --- Tech ---
  q5: {
    section: "tech",
    title: "今天有没有大公司宣布关闭或降级某个产品/API？",
  },
  q6: {
    section: "tech",
    title: "这周 GitHub Trending 里增长最快的开发者工具/框架是什么？",
    cardLabel: "增长最快的工具",
  },
  q7: {
    section: "tech",
    title: "HuggingFace 上这周最热的模型是什么？适合做什么消费级产品？",
  },
  q8: {
    section: "tech",
    title: "今天有没有新的开源 AI 模型跑分超过了闭源模型？",
  },
  q9: {
    section: "tech",
    title: "最近 Show HN 里获得最多关注的项目用的是什么技术栈？有没有新兴组合？",
  },

  // --- Competitive ---
  q10: {
    section: "competitive",
    title: "这周有没有独立开发者公开分享了自己的营收数据？",
  },
  q11: {
    section: "competitive",
    title: "最近 GitHub 上有没有老项目突然复活（star 暴涨）？",
  },
  q12: {
    section: "competitive",
    title: "今天 HN 首页上有没有 \"XX is dead\" 或 \"Why I switched from XX\" 类型的文章？",
  },

  // --- Trends ---
  q13: {
    section: "trends",
    title: "本周出现频率最高的技术关键词是什么？和上周相比有什么变化？",
    cardLabel: "本周热词",
  },
  q14: {
    section: "trends",
    title: "最近 VC 和 YC 在密集讨论什么主题？有没有适合独立开发者切入的小角度？",
  },
  q15: {
    section: "trends",
    title: "Google Trends 上哪些 AI 相关的搜索词在持续下降？可能预示什么？",
  },
  q16: {
    section: "trends",
    title: "今天全球开发者社区讨论的话题里，中国和海外有什么明显的温差？",
  },

  // --- Action ---
  q17: {
    section: "action",
    title: "如果我今天只有 2 小时做 side project，基于今天的数据，我应该做什么？",
    cardLabel: "今日 2 小时行动",
  },
  q18: {
    section: "action",
    title: "今天有没有适合做「周末项目」验证的 idea？",
    cardLabel: "周末项目 idea",
  },
  q19: {
    section: "action",
    title: "今天最反直觉的发现是什么？有什么东西火得出乎意料或冷得出乎意料？",
  },
  q20: {
    section: "discovery",
    title: "今天 Product Hunt 上哪些产品和开发者工具领域重叠？它们的定位和竞合关系是什么？",
    cardLabel: "PH 竞品雷达",
  },
};
