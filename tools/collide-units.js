#!/usr/bin/env node

/**
 * 跨域碰撞脚本 —— 从不同主题域中随机配对内容单元，发现意外连接
 *
 * 用法: node 07-脚本与工具/collide-units.js [--top 30] [--seed 42]
 *
 * 流程:
 *   1. 加载 02-内容单元库/ 下所有 .md 文件
 *   2. 按 themes 字段将单元聚类到主题域
 *   3. 跨域配对，计算碰撞潜力分数
 *   4. 输出 top-N 碰撞卡片到 03-处理状态/碰撞卡片.md 和 .json
 */

const fs = require("fs");
const path = require("path");

// ─── 路径 ────────────────────────────────────────────────────────────────────

const root = path.resolve(process.cwd());
const unitRoot = path.join(root, "02-内容单元库");
const outputDir = path.join(root, "03-处理状态");

const typeDirs = {
  QST: "问题单元",
  CON: "概念单元",
  OPI: "观点单元",
  CAS: "案例单元",
  SOL: "方案单元",
};

// ─── 参数解析 ──────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) result[key] = true;
    else {
      result[key] = next;
      i += 1;
    }
  }
  return result;
}

const args = parseArgs(process.argv.slice(2));
const TOP_N = parseInt(args.top, 10) || 30;
const SEED = args.seed ? parseInt(args.seed, 10) : null;

// ─── 伪随机（可复现） ────────────────────────────────────────────────────

function createRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const rng = SEED !== null ? createRng(SEED) : Math.random;

// ─── 文件读取工具（复用 smart-assemble.js 模式）────────────────────────

function walkMd(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkMd(full));
    else if (entry.isFile() && entry.name.endsWith(".md")) files.push(full);
  }
  return files;
}

function readFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?/);
  return match ? match[1] : "";
}

function getFM(frontmatter, field) {
  const match = frontmatter.match(new RegExp(`^${field}:\\s*(.+)$`, "m"));
  return match ? match[1].trim() : "";
}

function getListFM(frontmatter, field) {
  const match = frontmatter.match(new RegExp(`^${field}:\\n((?:\\s+-\\s+.+\\n?)*)`, "m"));
  if (!match) return [];
  return match[1]
    .split("\n")
    .map((l) => l.trim().replace(/^- /, "").trim())
    .filter(Boolean);
}

function readBody(content) {
  const match = content.match(/^---\n[\s\S]*?\n---\n?([\s\S]*)$/);
  return match ? match[1] : content;
}

function getSection(body, heading) {
  const match = body.match(new RegExp(`## ${heading}\\n\\n([\\s\\S]*?)(?=\\n## |$)`));
  return match ? match[1].trim() : "";
}

function oneLine(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

// ─── 加载所有内容单元 ─────────────────────────────────────────────────────

function loadAllUnits() {
  const units = [];
  for (const [prefix, dir] of Object.entries(typeDirs)) {
    const unitDir = path.join(unitRoot, dir);
    const files = walkMd(unitDir);
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const fm = readFrontmatter(content);
      const body = readBody(content);

      const unit = {
        prefix,
        file,
        basename: path.basename(file, ".md"),
        id: getFM(fm, "id"),
        title: getFM(fm, "title"),
        question_text: getFM(fm, "question_text"),
        concept_definition: getFM(fm, "concept_definition"),
        core_claim: getFM(fm, "core_claim"),
        case_summary: getFM(fm, "case_summary"),
        solution_summary: getFM(fm, "solution_summary"),
        themes: getListFM(fm, "themes"),
        keywords: getListFM(fm, "keywords"),
        narrative_position: getFM(fm, "narrative_position"),
        emotional_tone: getFM(fm, "emotional_tone"),
        article_intent: getFM(fm, "article_intent"),
        source_article_title: getFM(fm, "source_article_title"),
      };

      // 便捷摘要方法
      unit.getSummary = function () {
        if (this.prefix === "QST") return oneLine(this.question_text || getSection(body, "核心内容"));
        if (this.prefix === "CON") return oneLine(this.concept_definition || getSection(body, "核心内容"));
        if (this.prefix === "OPI") return oneLine(this.core_claim || getSection(body, "核心内容"));
        if (this.prefix === "CAS") return oneLine(this.case_summary || getSection(body, "核心内容"));
        if (this.prefix === "SOL") return oneLine(this.solution_summary || getSection(body, "核心内容"));
        return oneLine(getSection(body, "核心内容"));
      };

      units.push(unit);
    }
  }
  return units;
}

// ─── 主题域聚类 ─────────────────────────────────────────────────────────────

/**
 * 将单元按 themes 聚类。
 * 一个单元可能属于多个主题域，我们在碰撞时只要求两个单元
 * 没有任何共同 theme 就算"跨域"。
 *
 * 为了加速，先构建 theme -> unit[] 索引。
 */
function buildThemeIndex(units) {
  const index = new Map(); // theme -> Set<unitIndex>
  units.forEach((u, i) => {
    for (const t of u.themes) {
      if (!index.has(t)) index.set(t, new Set());
      index.get(t).add(i);
    }
  });
  return index;
}

// ─── 碰撞潜力计算 ──────────────────────────────────────────────────────────

// 情绪互补映射：两种情绪如果互补，碰撞更有火花
const TONE_AFFINITY = {
  "刺痛|共情": 3,
  "刺痛|温暖": 2,
  "紧迫|释然": 3,
  "紧迫|幽默": 2,
  "冷静|刺痛": 2,
  "冷静|紧迫": 2,
  "幽默|温暖": 1,
  "幽默|好奇": 2,
  "好奇|紧迫": 2,
  "好奇|刺痛": 2,
  "共情|释然": 2,
  "温暖|释然": 1,
  "幽默|刺痛": 3,
  "冷静|共情": 2,
};

function getToneAffinity(toneA, toneB) {
  if (!toneA || !toneB) return 0;
  if (toneA === toneB) return 0; // 相同情绪不加分
  const key1 = `${toneA}|${toneB}`;
  const key2 = `${toneB}|${toneA}`;
  return TONE_AFFINITY[key1] || TONE_AFFINITY[key2] || 1; // 不同即有基础分
}

// 叙事位置互补：不同位置的单元天然可以组合
const POSITION_PAIR_SCORE = {
  "痛点引入|冲突建立": 3,
  "痛点引入|案例支撑": 2,
  "痛点引入|方案收束": 1,
  "冲突建立|概念展开": 3,
  "冲突建立|案例支撑": 2,
  "概念展开|案例支撑": 3,
  "概念展开|方案收束": 2,
  "案例支撑|方案收束": 3,
  "痛点引入|概念展开": 2,
  "冲突建立|方案收束": 1,
};

function getPositionScore(posA, posB) {
  if (!posA || !posB) return 0;
  if (posA === posB) return 1; // 同位置也能碰撞，但分数低
  const key1 = `${posA}|${posB}`;
  const key2 = `${posB}|${posA}`;
  return POSITION_PAIR_SCORE[key1] || POSITION_PAIR_SCORE[key2] || 2;
}

// 关键词跨域重叠：在不同语境下出现相同关键词 = 有趣的碰撞
function getKeywordOverlapBonus(unitA, unitB) {
  const kwA = new Set(unitA.keywords.map((k) => k.toLowerCase()));
  const kwB = new Set(unitB.keywords.map((k) => k.toLowerCase()));
  let overlap = 0;
  for (const k of kwA) {
    if (kwB.has(k)) overlap += 1;
  }
  // 有少量重叠是好的（说明有共同话题基础），太多说明太相似
  if (overlap === 0) return 0;
  if (overlap <= 2) return overlap * 3;
  return 6; // 上限，避免过于相似的单元得分过高
}

// 来源文章多样性加分：不同来源的碰撞更有价值
function getSourceDiversityBonus(unitA, unitB) {
  if (!unitA.source_article_title || !unitB.source_article_title) return 0;
  return unitA.source_article_title !== unitB.source_article_title ? 4 : 0;
}

// 单元类型多样性加分：不同类型（QST/CAS/OPI等）组合更丰富
function getTypeDiversityBonus(unitA, unitB) {
  return unitA.prefix !== unitB.prefix ? 3 : 0;
}

// 主题域距离：themes 完全不重叠 = 跨域碰撞核心价值
function getThemeDistance(unitA, unitB) {
  const themesA = new Set(unitA.themes);
  const themesB = new Set(unitB.themes);
  let overlap = 0;
  for (const t of themesA) {
    if (themesB.has(t)) overlap += 1;
  }
  // 跨域要求：overlap 必须为 0
  if (overlap > 0) return -1; // 标记为同域，不参与碰撞
  // themes 数量差异越大，域距离越远，碰撞越有趣
  const diff = Math.abs(themesA.size - themesB.size);
  return 2 + Math.min(diff, 3); // 基础 2 分，差异最多加 3
}

// 从摘要文本中提取高频词，用于检测跨域语义关联
function extractContentTokens(unit) {
  const text = [
    unit.getSummary(),
    unit.title,
    ...unit.keywords,
  ].join(" ");
  // 提取 2-4 字的中文词片段
  const tokens = new Set();
  const cleanText = text.replace(/[^一-龥a-zA-Z0-9]/g, " ");
  for (const seg of cleanText.split(/\s+/)) {
    if (seg.length >= 2 && seg.length <= 4) tokens.add(seg);
  }
  return tokens;
}

/**
 * 计算两个单元的碰撞潜力分数。
 * 返回 -1 表示同域（不碰撞），>= 0 表示可碰撞，越高越好。
 */
function computeCollisionScore(unitA, unitB) {
  // 1. 必须跨域
  const themeDistance = getThemeDistance(unitA, unitB);
  if (themeDistance < 0) return -1;

  // 2. 情绪互补
  const toneScore = getToneAffinity(unitA.emotional_tone, unitB.emotional_tone);

  // 3. 叙事位置互补
  const posScore = getPositionScore(unitA.narrative_position, unitB.narrative_position);

  // 4. 关键词跨域重叠
  const kwScore = getKeywordOverlapBonus(unitA, unitB);

  // 5. 来源多样性
  const srcScore = getSourceDiversityBonus(unitA, unitB);

  // 6. 类型多样性
  const typeScore = getTypeDiversityBonus(unitA, unitB);

  // 7. 内容文本的隐性关联（不同域但有共同话题词 = 意外连接）
  const tokensA = extractContentTokens(unitA);
  const tokensB = extractContentTokens(unitB);
  let textOverlap = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) textOverlap += 1;
  }
  // 少量文本重叠 = 有趣的隐性连接；太多 = 太相似
  const textScore = textOverlap === 0 ? 0 : textOverlap <= 3 ? textOverlap * 2 : 6;

  // 加权汇总（权重经过调优，让分数分布更分散）
  return themeDistance * 4 + toneScore * 3 + posScore * 3 + kwScore * 2 + srcScore * 2 + typeScore * 2 + textScore;
}

// ─── 碰撞采样策略 ──────────────────────────────────────────────────────────

/**
 * 对于大规模单元库（1500+），暴力全量配对不可行（~1.2M 对）。
 * 策略：
 *   1. 按主题域分组
 *   2. 从每个域中随机采样代表性单元
 *   3. 只在采样单元之间做跨域配对
 *   4. 对所有配对打分排序取 top-N
 */
function sampleCollisions(units, themeIndex, topN) {
  // 1. 按主题域分组（每个单元取其第一个 theme 作为主域）
  const domainMap = new Map(); // domain -> unit[]
  for (const unit of units) {
    const domain = unit.themes[0] || "未分类";
    if (!domainMap.has(domain)) domainMap.set(domain, []);
    domainMap.get(domain).push(unit);
  }

  console.log(`共发现 ${domainMap.size} 个主题域`);

  // 2. 每个域采样最多 15 个单元（大域随机采样，小域全保留）
  const SAMPLE_PER_DOMAIN = 15;
  const sampled = [];
  const domainNames = [...domainMap.keys()];

  for (const domain of domainNames) {
    const domainUnits = domainMap.get(domain);
    if (domainUnits.length <= SAMPLE_PER_DOMAIN) {
      sampled.push(...domainUnits);
    } else {
      // Fisher-Yates 采样
      const shuffled = [...domainUnits];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      sampled.push(...shuffled.slice(0, SAMPLE_PER_DOMAIN));
    }
  }

  console.log(`采样后保留 ${sampled.length} 个单元（跨 ${domainNames.length} 个域）`);

  // 3. 跨域配对打分
  const pairs = [];
  for (let i = 0; i < sampled.length; i++) {
    for (let j = i + 1; j < sampled.length; j++) {
      const score = computeCollisionScore(sampled[i], sampled[j]);
      if (score >= 0) {
        pairs.push({ a: sampled[i], b: sampled[j], score });
      }
    }
  }

  console.log(`共计算 ${pairs.length} 个跨域碰撞对`);

  // 4. 按分数降序，取 top-N（分数相同时随机打乱）
  pairs.sort((x, y) => {
    if (y.score !== x.score) return y.score - x.score;
    return rng() - 0.5;
  });

  return pairs.slice(0, topN);
}

// ─── 碰撞卡片生成 ──────────────────────────────────────────────────────────

function getUnitCore(unit) {
  const summary = unit.getSummary();
  if (summary) return summary.slice(0, 150);
  return unit.title;
}

function generateCollisionCardMarkdown(index, pair) {
  const { a, b, score } = pair;
  const coreA = getUnitCore(a);
  const coreB = getUnitCore(b);

  const lines = [
    `## 碰撞卡片 #${index + 1}`,
    "",
    `**单元 A**: [${a.id}] ${a.title}`,
    `- 来源: ${a.source_article_title}`,
    `- 核心: ${coreA}`,
    `- 情绪: ${a.emotional_tone || "未标注"}`,
    `- 叙事位置: ${a.narrative_position || "未标注"}`,
    `- 主题域: ${a.themes.join("、")}`,
    "",
    `**单元 B**: [${b.id}] ${b.title}`,
    `- 来源: ${b.source_article_title}`,
    `- 核心: ${coreB}`,
    `- 情绪: ${b.emotional_tone || "未标注"}`,
    `- 叙事位置: ${b.narrative_position || "未标注"}`,
    `- 主题域: ${b.themes.join("、")}`,
    "",
    `**碰撞潜力**: ${score} 分`,
    "",
    `**碰撞点**: 待AI分析：[${a.title}] x [${b.title}] 可能产生什么化学反应？`,
    "",
    `**可能的选题方向**: 待AI分析：将「${a.themes[0] || a.emotional_tone}」视角的 ${coreA.slice(0, 30)}… 与「${b.themes[0] || b.emotional_tone}」视角的 ${coreB.slice(0, 30)}… 结合，可以写什么？`,
    "",
    "---",
    "",
  ];

  return lines.join("\n");
}

function generateCollisionCardJson(index, pair) {
  const { a, b, score } = pair;
  const coreA = getUnitCore(a);
  const coreB = getUnitCore(b);

  return {
    index: index + 1,
    score,
    unit_a: {
      id: a.id,
      title: a.title,
      source_article_title: a.source_article_title,
      core: coreA,
      emotional_tone: a.emotional_tone,
      narrative_position: a.narrative_position,
      themes: a.themes,
      keywords: a.keywords,
    },
    unit_b: {
      id: b.id,
      title: b.title,
      source_article_title: b.source_article_title,
      core: coreB,
      emotional_tone: b.emotional_tone,
      narrative_position: b.narrative_position,
      themes: b.themes,
      keywords: b.keywords,
    },
    collision_point: `待AI分析：[${a.title}] x [${b.title}] 可能产生什么化学反应？`,
    topic_direction: `待AI分析：将「${a.themes[0] || a.emotional_tone}」视角与「${b.themes[0] || b.emotional_tone}」视角结合，可以写什么？`,
  };
}

// ─── 主流程 ────────────────────────────────────────────────────────────────

console.log("=== 跨域碰撞引擎 ===\n");

// 1. 加载单元
console.log("正在加载内容单元...");
const units = loadAllUnits();
console.log(`共加载 ${units.length} 个内容单元\n`);

if (units.length < 2) {
  console.error("单元数量不足，无法进行碰撞。");
  process.exit(1);
}

// 2. 构建主题索引
const themeIndex = buildThemeIndex(units);
console.log(`共 ${themeIndex.size} 个主题标签\n`);

// 3. 采样碰撞
console.log(`正在计算跨域碰撞（取 top ${TOP_N}）...`);
const topPairs = sampleCollisions(units, themeIndex, TOP_N);
console.log(`碰撞计算完成，共 ${topPairs.length} 对\n`);

if (topPairs.length === 0) {
  console.log("未找到有效的跨域碰撞对。");
  process.exit(0);
}

// 4. 输出统计
console.log("--- 碰撞分数分布 ---");
const scores = topPairs.map((p) => p.score);
console.log(`  最高: ${Math.max(...scores)}`);
console.log(`  最低: ${Math.min(...scores)}`);
console.log(`  平均: ${(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)}`);
console.log("");

// 5. 生成 Markdown
const datePrefix = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

const mdLines = [
  `# 跨域碰撞卡片`,
  "",
  `生成时间: ${datePrefix}`,
  `单元总数: ${units.length}`,
  `碰撞对数: ${topPairs.length}`,
  `采样策略: 每域最多 15 个单元，跨域随机配对`,
  "",
  `> 碰撞卡片展示来自不同主题域的内容单元配对，"碰撞点"和"选题方向"字段待人工或 AI 进一步分析。`,
  "",
  "---",
  "",
];

for (let i = 0; i < topPairs.length; i++) {
  mdLines.push(generateCollisionCardMarkdown(i, topPairs[i]));
}

const mdContent = mdLines.join("\n");

// 6. 生成 JSON
const jsonData = {
  generated_at: datePrefix,
  total_units: units.length,
  collision_pairs: topPairs.length,
  sampling_strategy: "每域最多 15 个单元，跨域随机配对",
  cards: topPairs.map((pair, i) => generateCollisionCardJson(i, pair)),
};

// 7. 写入文件
fs.mkdirSync(outputDir, { recursive: true });

const mdPath = path.join(outputDir, "碰撞卡片.md");
const jsonPath = path.join(outputDir, "碰撞卡片.json");

fs.writeFileSync(mdPath, mdContent, "utf8");
fs.writeFileSync(jsonPath, JSON.stringify(jsonData, null, 2), "utf8");

console.log(`Markdown 输出: ${mdPath}`);
console.log(`JSON 输出:     ${jsonPath}`);
console.log("\n完成！");

// 8. 打印 top 5 预览
console.log("\n--- Top 5 碰撞预览 ---\n");
for (let i = 0; i < Math.min(5, topPairs.length); i++) {
  const { a, b, score } = topPairs[i];
  console.log(
    `#${i + 1} [${score}分] ${a.id} (${a.themes[0]}) × ${b.id} (${b.themes[0]})`
  );
  console.log(`    ${a.emotional_tone || "?"} + ${b.emotional_tone || "?"} | ${a.narrative_position || "?"} + ${b.narrative_position || "?"}`);
  console.log("");
}
