#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(process.cwd());
const unitRoot = path.join(root, "02-内容单元库");
const themeRoot = path.join(root, "05-主题地图");
const stateRoot = path.join(root, "03-处理状态");
const outputCsv = path.join(stateRoot, "高价值单元队列.csv");
const outputSummary = path.join(stateRoot, "高价值单元队列总览.md");

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

// 读取所有内容单元
function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full));
    else if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".md") files.push(full);
  }
  return files;
}

function extractFrontmatter(content) {
  // 支持多种换行符格式
  const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?/);
  return match ? match[1] : "";
}

function getScalar(frontmatter, field) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = frontmatter.match(new RegExp(`^${escaped}:\\s*(.+)$`, "m"));
  return match ? match[1].trim() : "";
}

function getList(frontmatter, field) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = frontmatter.match(new RegExp(`^${escaped}:\\n((?:\\s+-\\s+.+\\n?)*)`, "m"));
  if (!match) return [];
  return match[1]
    .split("\n")
    .map((line) => line.trim().replace(/^- /, "").trim())
    .filter(Boolean);
}

function getRelationships(frontmatter) {
  if (/^relationships:\s*\[\s*\]\s*$/m.test(frontmatter)) return [];
  const lines = frontmatter.split("\n");
  const start = lines.findIndex((line) => line.trim() === "relationships:");
  if (start === -1) return [];
  const block = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.startsWith("  ")) break;
    block.push(line);
  }
  const relationships = [];
  let current = null;
  for (const line of block) {
    const trimmed = line.trim();
    if (trimmed.startsWith("- type:")) {
      if (current) relationships.push(current);
      current = { type: trimmed.slice("- type:".length).trim(), target: "", note: "" };
      continue;
    }
    if (!current) continue;
    if (trimmed.startsWith("target:")) current.target = trimmed.slice("target:".length).trim();
    if (trimmed.startsWith("note:")) current.note = trimmed.slice("note:".length).trim();
  }
  if (current) relationships.push(current);
  return relationships;
}

// 读取主题地图，找出中心节点
function findCentralUnits() {
  const themeFiles = walkFiles(themeRoot);
  const unitMentions = new Map(); // unitId -> mentionCount

  for (const file of themeFiles) {
    const content = fs.readFileSync(file, "utf8");
    const links = [...content.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1]);

    for (const link of links) {
      const unitId = link.split("_")[0]; // 从文件名提取 ID
      if (unitId) {
        unitMentions.set(unitId, (unitMentions.get(unitId) || 0) + 1);
      }
    }
  }

  return unitMentions;
}

// 识别冲突密度
function findConflictDensity(units) {
  const conflictPairs = new Map(); // unitId -> conflictCount

  for (const unit of units) {
    const conflicts = unit.relationships.filter((r) => r.type === "冲突");
    conflictPairs.set(unit.id, (conflictPairs.get(unit.id) || 0) + conflicts.length);
  }

  return conflictPairs;
}

// 识别稀缺单元（观点独一无二）
function findScarceUnits(units) {
  const claimMap = new Map(); // claim -> unitIds[]

  for (const unit of units) {
    if (unit.type === "观点单元" && unit.core_claim) {
      const claim = unit.core_claim.toLowerCase().trim();
      if (!claimMap.has(claim)) claimMap.set(claim, []);
      claimMap.get(claim).push(unit.id);
    }
  }

  const scarceUnits = new Set();
  for (const [claim, unitIds] of claimMap) {
    if (unitIds.length === 1) {
      scarceUnits.add(unitIds[0]);
    }
  }

  return scarceUnits;
}

// 检查是否已标注脉络字段
function hasNarrativeFields(unit) {
  return unit.narrative_position && unit.emotional_tone && unit.article_intent;
}

// 主函数
function main() {
  console.log("开始识别高价值单元...");

  const unitFiles = walkFiles(unitRoot);
  const units = unitFiles.map((file) => {
    const content = fs.readFileSync(file, "utf8");
    const frontmatter = extractFrontmatter(content);
    return {
      file,
      relPath: path.relative(root, file).replaceAll(path.sep, "/"),
      id: getScalar(frontmatter, "id"),
      type: getScalar(frontmatter, "type"),
      title: getScalar(frontmatter, "title"),
      core_claim: getScalar(frontmatter, "core_claim"),
      concept_definition: getScalar(frontmatter, "concept_definition"),
      narrative_position: getScalar(frontmatter, "narrative_position"),
      emotional_tone: getScalar(frontmatter, "emotional_tone"),
      article_intent: getScalar(frontmatter, "article_intent"),
      source_article_title: getScalar(frontmatter, "source_article_title"),
      themes: getList(frontmatter, "themes"),
      keywords: getList(frontmatter, "keywords"),
      relationships: getRelationships(frontmatter),
    };
  });

  console.log(`共读取 ${units.length} 个内容单元`);

  // 1. 找出中心节点单元
  const centralUnits = findCentralUnits();
  console.log(`主题地图中提及的单元数：${centralUnits.size}`);

  // 2. 识别冲突密度
  const conflictDensity = findConflictDensity(units);
  console.log(`有冲突关系的单元数：${[...conflictDensity.values()].filter((c) => c > 0).length}`);

  // 3. 识别稀缺单元
  const scarceUnits = findScarceUnits(units);
  console.log(`稀缺单元数：${scarceUnits.size}`);

  // 4. 识别未标注脉络字段的单元
  const unannotatedUnits = units.filter((u) => !hasNarrativeFields(u));
  console.log(`未标注脉络字段的单元数：${unannotatedUnits.length}`);

  // 5. 计算优先级分数
  const scoredUnits = units.map((unit) => {
    let score = 0;

    // 结构位置（最优先）：在主题地图中被提及的次数
    const mentionCount = centralUnits.get(unit.id) || 0;
    score += mentionCount * 10;

    // 冲突密度：与其他单元形成冲突关系的数量
    const conflicts = conflictDensity.get(unit.id) || 0;
    score += conflicts * 5;

    // 稀缺性：观点独一无二
    if (scarceUnits.has(unit.id)) {
      score += 3;
    }

    // 未标注脉络字段（优先处理）
    if (!hasNarrativeFields(unit)) {
      score += 2;
    }

    return {
      ...unit,
      score,
      mentionCount,
      conflicts,
      isScarce: scarceUnits.has(unit.id),
      hasNarrative: hasNarrativeFields(unit),
    };
  });

  // 6. 按分数排序
  scoredUnits.sort((a, b) => b.score - a.score);

  // 7. 输出 CSV
  const csvRows = [
    ["id", "type", "title", "score", "mentionCount", "conflicts", "isScarce", "hasNarrative", "file"],
  ];

  for (const unit of scoredUnits) {
    csvRows.push([
      unit.id,
      unit.type,
      unit.title,
      unit.score,
      unit.mentionCount,
      unit.conflicts,
      unit.isScarce ? "是" : "否",
      unit.hasNarrative ? "是" : "否",
      unit.relPath,
    ]);
  }

  const csvContent = csvRows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  fs.writeFileSync(outputCsv, csvContent + "\n");

  // 8. 输出总览
  const top50 = scoredUnits.slice(0, 50);
  const summaryLines = [
    "# 高价值单元队列总览",
    "",
    `最后更新：${today}`,
    "",
    "## 统计信息",
    "",
    `- 内容单元总数：${units.length}`,
    `- 主题地图中提及的单元数：${centralUnits.size}`,
    `- 有冲突关系的单元数：${[...conflictDensity.values()].filter((c) => c > 0).length}`,
    `- 稀缺单元数：${scarceUnits.size}`,
    `- 未标注脉络字段的单元数：${unannotatedUnits.length}`,
    "",
    "## 优先级计算规则",
    "",
    "1. **结构位置（最优先）**：在主题地图中被提及的次数 × 10",
    "2. **冲突密度**：与其他单元形成冲突关系的数量 × 5",
    "3. **稀缺性**：观点独一无二 +3",
    "4. **未标注脉络字段**：+2",
    "",
    "## 处理队列（Top 50）",
    "",
    "| 排名 | ID | 类型 | 标题 | 分数 | 提及次数 | 冲突数 | 稀缺 | 已标注 |",
    "|------|-----|------|------|------|----------|--------|------|--------|",
  ];

  for (let i = 0; i < top50.length; i++) {
    const unit = top50[i];
    summaryLines.push(
      `| ${i + 1} | ${unit.id} | ${unit.type} | ${unit.title} | ${unit.score} | ${unit.mentionCount} | ${unit.conflicts} | ${unit.isScarce ? "是" : "否"} | ${unit.hasNarrative ? "是" : "否"} |`
    );
  }

  summaryLines.push("");
  summaryLines.push("## 下一步行动");
  summaryLines.push("");
  summaryLines.push("1. 按队列顺序逐批处理（每批 10-20 个单元）");
  summaryLines.push("2. 回溯原文精读，补全空缺字段");
  summaryLines.push("3. 标注四个脉络字段");
  summaryLines.push("4. 建立单元间关系");
  summaryLines.push("5. 向用户报告改动");

  fs.writeFileSync(outputSummary, summaryLines.join("\n") + "\n");

  console.log(`\n输出文件：`);
  console.log(`- ${outputCsv}`);
  console.log(`- ${outputSummary}`);
  console.log(`\nTop 10 高价值单元：`);

  for (let i = 0; i < Math.min(10, top50.length); i++) {
    const unit = top50[i];
    console.log(`${i + 1}. [${unit.score}分] ${unit.id} - ${unit.title}`);
  }
}

main();
