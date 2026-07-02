#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(process.cwd());
const unitRoot = path.join(root, "02-内容单元库");
const assemblyRoot = path.join(root, "06-选题装配");

const typeDirs = {
  QST: "问题单元",
  CON: "概念单元",
  OPI: "观点单元",
  CAS: "案例单元",
  SOL: "方案单元",
};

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
  return match[1].split("\n").map(l => l.trim().replace(/^- /, "").trim()).filter(Boolean);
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

function splitList(value) {
  return String(value || "").split(",").map(s => s.trim()).filter(Boolean);
}

// 计算单元与关键词的匹配分数
function scoreUnit(unit, keywords) {
  let score = 0;
  const text = [
    unit.title,
    unit.question_text,
    unit.concept_definition,
    unit.core_claim,
    unit.case_summary,
    unit.solution_summary,
    ...unit.themes,
    ...unit.keywords,
    unit.source_article_title,
  ].join(" ").toLowerCase();

  for (const kw of keywords) {
    const kwLower = kw.toLowerCase();
    // 精确匹配关键词
    if (text.includes(kwLower)) {
      score += 10;
    }
    // 部分匹配
    for (const word of kwLower.split(/\s+/)) {
      if (word.length >= 2 && text.includes(word)) {
        score += 3;
      }
    }
  }

  // 同源加分：如果来源文章标题匹配
  if (unit.source_article_title && keywords.some(kw => unit.source_article_title.includes(kw))) {
    score += 20;
  }

  // 主题匹配加分
  for (const theme of unit.themes) {
    if (keywords.some(kw => theme.includes(kw) || kw.includes(theme))) {
      score += 5;
    }
  }

  return score;
}

// 读取所有内容单元
function loadAllUnits() {
  const units = [];
  for (const [prefix, dir] of Object.entries(typeDirs)) {
    const unitDir = path.join(unitRoot, dir);
    const files = walkMd(unitDir);
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const fm = readFrontmatter(content);
      const body = readBody(content);
      const relPath = path.relative(root, file).replaceAll(path.sep, "/");

      units.push({
        prefix,
        file,
        relPath,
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
        body,
        getSummary() {
          if (this.prefix === "QST") return oneLine(this.question_text || getSection(this.body, "核心内容"));
          if (this.prefix === "CON") return oneLine(this.concept_definition || getSection(this.body, "核心内容"));
          if (this.prefix === "OPI") return oneLine(this.core_claim || getSection(this.body, "核心内容"));
          if (this.prefix === "CAS") return oneLine(this.case_summary || getSection(this.body, "核心内容"));
          if (this.prefix === "SOL") return oneLine(this.solution_summary || getSection(this.body, "核心内容"));
          return oneLine(getSection(this.body, "核心内容"));
        },
      });
    }
  }
  return units;
}

// 智能装配
function smartAssemble(title, keywords, units) {
  // 按类型分组
  const byType = { QST: [], CON: [], OPI: [], CAS: [], SOL: [] };
  for (const unit of units) {
    const score = scoreUnit(unit, keywords);
    if (score > 0) {
      byType[unit.prefix].push({ ...unit, score });
    }
  }

  // 每个类型按分数排序，取 top 3
  const topByType = {};
  for (const [prefix, items] of Object.entries(byType)) {
    items.sort((a, b) => b.score - a.score);
    topByType[prefix] = items.slice(0, 3);
  }

  // 按叙事位置排序，优先选匹配叙事位置的单元
  const narrativeOrder = ["痛点引入", "冲突建立", "概念展开", "案例支撑", "方案收束"];

  function pickBest(candidates, preferredPosition) {
    if (candidates.length === 0) return null;
    // 优先选叙事位置匹配的
    const positionMatch = candidates.find(u => u.narrative_position === preferredPosition);
    if (positionMatch) return positionMatch;
    // 否则选分数最高的
    return candidates[0];
  }

  const primary = {
    QST: pickBest(topByType.QST, "痛点引入"),
    CON: pickBest(topByType.CON, "概念展开"),
    OPI: pickBest(topByType.OPI, "冲突建立"),
    CAS: pickBest(topByType.CAS, "案例支撑"),
    SOL: pickBest(topByType.SOL, "方案收束"),
  };

  // 补充单元（排除已选的主单元）
  const primaryIds = new Set(Object.values(primary).filter(Boolean).map(u => u.id));
  const extras = { QST: [], CON: [], OPI: [], CAS: [], SOL: [] };
  for (const [prefix, items] of Object.entries(topByType)) {
    extras[prefix] = items.filter(u => !primaryIds.has(u.id));
  }

  return { primary, extras, topByType };
}

// 生成装配稿
function generateAssembly(title, keywords, result) {
  const { primary, extras } = result;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const lines = [
    `# 选题装配：${title}`,
    "",
    "## 装配理由",
    "",
    `基于关键词「${keywords.join("、")}」从内容单元库中智能匹配，按叙事位置（痛点引入→冲突建立→概念展开→案例支撑→方案收束）组织。`,
    "",
    "## 核心调用单元",
    "",
  ];

  const sections = [
    { prefix: "QST", label: "问题", desc: "痛点引入" },
    { prefix: "CON", label: "概念", desc: "概念展开" },
    { prefix: "OPI", label: "观点", desc: "冲突建立" },
    { prefix: "CAS", label: "案例", desc: "案例支撑" },
    { prefix: "SOL", label: "方案", desc: "方案收束" },
  ];

  for (const sec of sections) {
    const unit = primary[sec.prefix];
    lines.push(`### ${sec.label}（${sec.desc}）`, "");
    if (unit) {
      lines.push(
        `- [[${unit.basename}]]`,
        `  - 匹配分数：${unit.score}`,
        `  - 叙事位置：${unit.narrative_position || "未标注"}`,
        `  - 情绪基调：${unit.emotional_tone || "未标注"}`,
        `  - 核心意图：${unit.article_intent || "未标注"}`,
        `  - 摘要：${unit.getSummary().slice(0, 120)}`,
      );
    } else {
      lines.push("- 未找到匹配单元");
    }
    lines.push("");
  }

  // 补充单元
  lines.push("## 可追加调用单元", "");
  for (const sec of sections) {
    const extra = extras[sec.prefix];
    if (extra.length > 0) {
      lines.push(
        `- 补充${sec.label}：${extra.map(u => `[[${u.basename}]]（${u.getSummary().slice(0, 40)}…）`).join("、")}`,
      );
    } else {
      lines.push(`- 补充${sec.label}：暂无`);
    }
  }
  lines.push("");

  // 表达骨架
  lines.push("## 表达骨架", "");
  const q = primary.QST;
  const o = primary.OPI;
  const c = primary.CON;
  const ca = primary.CAS;
  const s = primary.SOL;

  lines.push(
    `### 开头\n\n${q ? q.getSummary().slice(0, 120) : "待补：提出痛点问题"}`,
    "",
    `### 中段 1（冲突）\n\n${o ? o.getSummary().slice(0, 120) : "待补：建立核心判断"}`,
    "",
    `### 中段 2（展开）\n\n${c ? c.getSummary().slice(0, 120) : "待补：展开关键概念"}`,
    "",
    `### 中段 3（案例）\n\n${ca ? ca.getSummary().slice(0, 120) : "待补：用案例支撑"}`,
    "",
    `### 结尾（方案）\n\n${s ? s.getSummary().slice(0, 120) : "待补：给出行动路径"}`,
  );

  return lines.join("\n") + "\n";
}

// 主函数
const args = parseArgs(process.argv.slice(2));
if (!args.title) {
  console.error("用法：node smart-assemble.js --title '选题标题' --keywords '关键词1,关键词2'");
  process.exit(1);
}

const title = args.title;
const keywords = splitList(args.keywords || title);

console.log(`选题：${title}`);
console.log(`关键词：${keywords.join("、")}`);
console.log("");

console.log("正在加载内容单元...");
const units = loadAllUnits();
console.log(`共加载 ${units.length} 个内容单元`);

console.log("正在智能匹配...");
const result = smartAssemble(title, keywords, units);

// 输出匹配结果
for (const [prefix, items] of Object.entries(result.topByType)) {
  console.log(`\n${prefix} Top 3:`);
  for (const item of items) {
    console.log(`  [${item.score}分] ${item.id} - ${item.title} (叙事:${item.narrative_position || "?"} 情绪:${item.emotional_tone || "?"})`);
  }
}

// 生成装配稿
const assembly = generateAssembly(title, keywords, result);
const datePrefix = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const slug = title.replace(/[\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim();
const outPath = path.join(assemblyRoot, `${datePrefix}_${slug}_智能装配.md`);
fs.mkdirSync(assemblyRoot, { recursive: true });
fs.writeFileSync(outPath, assembly);

console.log(`\n装配稿已生成：${outPath}`);
