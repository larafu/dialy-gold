import { ReportData } from "@/lib/types";

export const MOCK_REPORT: ReportData = {
  id: "rpt-2026-04-10",
  reportDate: "2026-04-10",
  title: "Dialy Gold — 2026-04-10",
  summary:
    "Data: HN Top 30 · Show HN Top 20 · Ask HN Top 10 · Best Stories Top 20 · GitHub Trending · Product Hunt Top 20 · 80+ comments analyzed",
  createdAt: "2026-04-10T08:00:00Z",
  questions: [
    {
      id: "q1-0410",
      questionKey: "q1",
      sectionKey: "discovery",
      questionTitle:
        "今天 Show HN 上有没有 solo founder 做的产品进了首页？做的什么、解决什么问题？",
      signalScore: 3,
      signalLabel: "🟢🟢🟢",
      sourceLabels: ["HN Show", "HN Comments", "Product Hunt"],
      answerMd: `今天 Show HN 有多个值得关注的 solo/small team 项目：

**Show HN: Is Hormuz open yet?**（450 分，197 评论）by @anonfunction — 一个追踪霍尔木兹海峡是否开放的实时监控网站。抓住了当前地缘政治热点，把复杂的航运信息简化为一个简单的 yes/no 页面。这是一个典型的「单一功能网站」成功案例——用最小的工程投入，解决一个时效性极强的信息需求。

**Show HN: CSS Studio – Design by hand, code by agent**（142 分，94 评论）by @SirHound — 让设计师用手绘方式设计，AI agent 自动生成代码。定位在 design-to-code 赛道。

**Show HN: I built a Cargo-like build tool for C/C++**（123 分，112 评论）by @randerson_112 — craft 是一个类似 Rust Cargo 的 C/C++ 构建工具，试图解决 CMake 的复杂性问题。`,
      takeawayMd:
        "「Is Hormuz open yet?」模式值得学习——找一个全球关注的实时事件，做一个极简的状态页。开发成本极低，流量天花板极高。类似思路可以应用在任何有时效性的「是/否」信息需求上。",
      sortOrder: 0,
    },
    {
      id: "q3-0410",
      questionKey: "q3",
      sectionKey: "discovery",
      questionTitle:
        "最近有没有 GitHub 上 star 增长极快但还没有商业化版本的开源项目？",
      signalScore: 3,
      signalLabel: "🟢🟢🟢",
      sourceLabels: ["GitHub Trending", "HN Show", "Product Hunt"],
      answerMd: `本周 GitHub 爆发性增长项目：

**NousResearch/hermes-agent**（Python，本周 +19,765 stars）— 「The agent that grows with you」，一个自主成长的 AI agent 框架。纯开源，没有商业化版本。独立开发者可以基于它构建垂直领域的 agent-as-a-service。

**siddharthvaddem/openscreen**（TypeScript，本周 +12,278 stars）— Screen Studio 的开源替代品，免费无水印的屏幕录制工具。Screen Studio 定价 $89，openscreen 完全免费开源。

**Yeachan-Heo/oh-my-codex**（TypeScript，本周 +9,737 stars）和 **oh-my-claudecode**（+5,219 stars）— 为 OpenAI Codex 和 Claude Code 添加 hooks、agent teams、HUD 等增强功能。

**forrestchang/andrej-karpathy-skills**（本周 +2,230 stars）— 一个 CLAUDE.md 文件，基于 Andrej Karpathy 对 LLM coding 缺陷的观察来改善 Claude Code 行为。一个纯文本文件能获得 2000+ star。`,
      takeawayMd:
        "oh-my-codex/oh-my-claudecode 的增长模式极有参考价值——不要从零做一个新工具，而是给已有的爆款工具做「增强插件」。Claude Code 和 Codex 的用户基数巨大，做它们的扩展生态是低风险高回报的策略。",
      sortOrder: 1,
    },
    {
      id: "q4-0410",
      questionKey: "q4",
      sectionKey: "discovery",
      questionTitle:
        "今天 HN 上讨论最激烈的「吐槽现有工具」的帖子是什么？大家在抱怨什么？",
      signalScore: 3,
      signalLabel: "🟢🟢🟢",
      sourceLabels: ["HN Top", "HN Comments", "HN Best"],
      answerMd: `最激烈的吐槽集中在两个方向：

**1. Microsoft 的产品锁定与暗黑模式**

- *Microsoft is employing dark patterns to goad users into paying for storage*（231 分，133 评论）
- *Veracrypt project update*（1253 分，487 评论）— Microsoft 突然终止了 VeraCrypt 的开发者账户
- WireGuard 作者在评论中确认遇到相同问题

**2. AI 工具的成本和质量**

- *Reallocating $100/Month Claude Code Spend to Zed and OpenRouter*（299 分，205 评论）
- *Claude mixes up who said what*（413 分，325 评论）
- *I've been waiting over a month for Anthropic to respond to my billing issue*（414 分，194 评论）`,
      takeawayMd:
        "Microsoft 对开源项目的账户封禁是一个巨大的信号——独立开发者应认真考虑减少对 Windows 签名体系的依赖。Claude Code $100/月的价格引发迁移讨论，「省钱版 AI coding」是一个明确的需求。",
      sortOrder: 2,
    },
    {
      id: "q6-0410",
      questionKey: "q6",
      sectionKey: "tech",
      questionTitle:
        "这周 GitHub Trending 里增长最快的开发者工具/框架是什么？解决什么问题？",
      signalScore: 2,
      signalLabel: "🟢🟢",
      sourceLabels: ["GitHub Trending", "HN"],
      answerMd: `开发者工具/框架类增长最快的项目：

**oh-my-codex**（+9,737 stars）— 给 OpenAI Codex 加 hooks、agent teams、HUD。解决的核心问题：AI coding agent 太「黑箱」，开发者想要更多可观测性和可控性。

**oh-my-claudecode**（+5,219 stars）— 同一作者给 Claude Code 做的类似工具，强调 teams-first multi-agent orchestration。

**claude-howto**（Python，+7,342 stars）— Claude Code 的可视化示例驱动指南，说明 Claude Code 的学习曲线是一个被低估的痛点。

**google-ai-edge/LiteRT-LM**（C++，+2,157 stars）— Google 的 on-device LLM runtime。`,
      takeawayMd:
        "一个人同时做了 Codex 和 Claude Code 的增强工具，两个都爆了。「AI coding agent 的可观测性层」是一个蓝海。做一个通用的 agent observability dashboard 可能有市场。",
      sortOrder: 3,
    },
    {
      id: "q13-0410",
      questionKey: "q13",
      sectionKey: "trends",
      questionTitle:
        "本周出现频率最高的技术关键词是什么？和上周相比有什么变化？",
      signalScore: 3,
      signalLabel: "🟢🟢🟢",
      sourceLabels: ["HN", "GitHub", "Product Hunt"],
      answerMd: `基于所有数据源的关键词频率分析：

**Top 5 高频关键词：**

1. **Claude Code / Claude** — 跨所有数据源密度最高（HN Top、GitHub Trending、Product Hunt）
2. **AI Agent** — GitHub Trending 头名（hermes-agent）、Product Hunt（Offsite, AgentMail）
3. **Open Source** — VeraCrypt/WireGuard 事件推动
4. **Microsoft（负面语境）** — 账户封禁、dark patterns
5. **Vibe Coding** — Product Hunt 明确标签、GitHub 生态

相比上周的变化：Microsoft 对开源的打压从零散事件变成系统性趋势。Claude Code 从「新鲜工具」变成「成本优化对象」——标志着它进入成熟期。`,
      takeawayMd:
        "Claude Code 生态正在快速膨胀。它不再只是一个工具，而是一个平台。做它的「周边产品」（plugins, configs, cost optimizers）是当前最确定的机会。",
      sortOrder: 4,
    },
    {
      id: "q17-0410",
      questionKey: "q17",
      sectionKey: "action",
      questionTitle:
        "如果我今天只有 2 小时做 side project，基于今天的数据，我应该做什么？",
      signalScore: 3,
      signalLabel: "🟢🟢🟢",
      sourceLabels: ["HN", "GitHub", "Product Hunt"],
      answerMd: `**推荐行动：做一个 Claude Code 成本仪表盘**

依据：
- *Reallocating $100/Month Claude Code Spend*（299 分，205 评论）证明痛点存在
- GitHub 上 andrej-karpathy-skills（+2,230 stars）证明 Claude Code 用户愿意为优化工具付出关注
- Product Hunt 上 Grass（259 票）证明 Claude Code 周边工具有市场

**具体做什么（2小时版本）：**
1. 做一个 CLI 工具或简单 web app，解析 Claude Code 的使用日志
2. 显示每天/每周的 token 消耗和估算成本
3. 给出优化建议（比如哪些请求可以用更便宜的模型）
4. 发到 GitHub，起名叫 claude-cost-tracker

**变现路径：** 免费开源核心功能，付费版提供自动切换到更便宜模型的 OpenRouter 集成。`,
      takeawayMd:
        "高可行性。只需要解析日志文件 + 做简单计算 + 输出报告。2 小时足够做一个 MVP。",
      sortOrder: 5,
    },
    {
      id: "q18-0410",
      questionKey: "q18",
      sectionKey: "action",
      questionTitle:
        "今天的数据里有没有什么适合做一个「周末项目」验证的 idea？",
      signalScore: 3,
      signalLabel: "🟢🟢🟢",
      sourceLabels: ["HN", "GitHub", "Product Hunt"],
      answerMd: `**Idea 1: 「Is [X] open yet?」生成器**
灵感来源：Is Hormuz open yet?（450 分）。做一个工具让任何人都能在 5 分钟内创建一个「Is [事件] [状态] yet?」的实时追踪页。变现：免费基础版，Pro $5/月。

**Idea 2: Dead Startup Rebuilder**
灵感来源：Product Hunt 上 Startups.RIP（181 票）。做一个更深度的版本：每个死掉创业公司的「尸检报告」+ AI 生成的重做建议 + 一键用 vibe coding 生成 MVP 的 prompt。变现：Freemium $9/月。

**Idea 3: Agent Inbox（类似 AgentMail 的简化版）**
灵感来源：AgentMail（197 票）。做一个轻量级版本：给每个 AI agent 一个简单的 webhook endpoint + 消息队列。用 Cloudflare Workers 实现，成本几乎为零。变现：Pro $10/月。`,
      takeawayMd:
        "Idea 1 的开发成本最低、验证速度最快。周六做 MVP，周日发 Show HN。",
      sortOrder: 6,
    },
    {
      id: "q20-0410",
      questionKey: "q20",
      sectionKey: "discovery",
      questionTitle:
        "今天 Product Hunt 上哪些产品和开发者工具领域重叠？它们的定位和竞合关系是什么？",
      signalScore: 3,
      signalLabel: "🟢🟢🟢",
      sourceLabels: ["Product Hunt", "GitHub", "HN"],
      answerMd: `**1. AI Coding Agent 基础设施**

| 产品 | 平台 | 热度 | 定位 |
|------|------|------|------|
| Grass | PH | 259 票 | Coding agent 的 dedicated VM |
| SmolVM | HN | 4 分 | 开源 sandbox VM for coding agents |
| oh-my-codex | GitHub | +9,737 stars | Codex 增强 |
| oh-my-claudecode | GitHub | +5,219 stars | Claude Code 增强 |

**2. 设计转代码工具**

| 产品 | 平台 | 热度 | 定位 |
|------|------|------|------|
| CSS Studio | HN | 142 分 | Design by hand, code by agent |
| Lunagraph | PH | 135 票 | Design canvas that writes code |

**3. 内容生成/营销工具**

Brila（PH 1044 票，第一名）— 从 Google Maps 评论生成单页网站。极度垂直的 AI 应用比通用工具更容易获得关注。`,
      takeawayMd:
        "AI coding agent 的「中间件层」是当前最拥挤但也最有机会的赛道。独立开发者的最佳策略：做一个极度垂直的「agent 工具」，然后 Product Hunt + Show HN + GitHub 三个渠道同时发。",
      sortOrder: 7,
    },
  ],
  homepageCards: [
    {
      id: "card-hero",
      cardType: "hero",
      questionKey: "q17",
      title: "如果我今天只有两个小时，基于当前信号，最值得做的 side project 动作是什么？",
      blurb:
        '做一个 "Claude Code Cost Tracker" 的 MVP。为什么是现在：Reallocating $100/Month Claude Code Spend（299 分，205 评论）证明了痛点存在。oh-my-codex 周增 9,737 star 说明 AI coding agent 用户群正在爆发式增长。这些用户接下来的第一个需求就是：我到底花了多少钱？',
      href: "/question/q17-0410",
      sortOrder: 0,
    },
    {
      id: "card-q3",
      cardType: "secondary",
      questionKey: "q3",
      title: "本周是否有增长很快、且存在明确商业空白的开源项目？",
      blurb:
        "本周 GitHub Trending 出现了一个极强信号：oh-my-codex — 周增 9,737 star。NousResearch/hermes-agent 周增 19,765 stars，纯开源无商业化。",
      href: "/question/q3-0410",
      sortOrder: 1,
    },
    {
      id: "card-q6",
      cardType: "secondary",
      questionKey: "q6",
      title: "本周增长最快的开发者工具或框架是什么？",
      blurb:
        "GitHub Trending 周榜数据清晰：oh-my-codex（+9,737 stars）、oh-my-claudecode（+5,219 stars）、claude-howto（+7,342 stars）。AI coding agent 增强工具正在成为独立品类。",
      href: "/question/q6-0410",
      sortOrder: 2,
    },
    {
      id: "card-q13",
      cardType: "secondary",
      questionKey: "q13",
      title: "本周出现频率最高的技术关键词是什么？",
      blurb:
        "Claude Code 跨所有数据源密度最高。AI Agent 是第二关键词。Microsoft 以负面语境上榜。Vibe Coding 生态持续扩张。",
      href: "/question/q13-0410",
      sortOrder: 3,
    },
    {
      id: "card-q18",
      cardType: "secondary",
      questionKey: "q18",
      title: "今天有没有适合做周末项目验证的 idea？",
      blurb:
        '3 个经过数据验证的周末 idea：「Is [X] open yet?」生成器、Dead Startup Rebuilder、Agent Inbox。开发成本最低的是 Idea 1。',
      href: "/question/q18-0410",
      sortOrder: 4,
    },
    {
      id: "card-q20",
      cardType: "secondary",
      questionKey: "q20",
      title: "Product Hunt 和开发者工具领域的竞品交叉分析",
      blurb:
        "AI coding agent 基础设施是当前最拥挤也最有机会的赛道。Grass、SmolVM、oh-my-codex 都在抢这个位置。",
      href: "/question/q20-0410",
      sortOrder: 5,
    },
  ],
};

// For archive page
export const MOCK_REPORTS_INDEX = [
  {
    reportDate: "2026-04-10",
    title: "Dialy Gold — 2026-04-10",
    questionCount: 8,
    summary:
      "Claude Code 生态爆发 · Microsoft 封禁开源项目 · Is Hormuz open yet 模式启示",
  },
  {
    reportDate: "2026-04-09",
    title: "Dialy Gold — 2026-04-09",
    questionCount: 8,
    summary:
      "AI Agent 周边工具持续增长 · Vibe Coding 成为主流叙事 · 开发者工具成本战升温",
  },
];
