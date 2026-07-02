#!/usr/bin/env node

/**
 * source-yield.js — 来源产率分析
 *
 * 哪些原始文章产出了最多可复用单元？哪些产出了死重？
 *
 * 用法:
 *   node source-yield.js
 */

const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const UNIT_DIRS = [
  "02-内容单元库/问题单元",
  "02-内容单元库/概念单元",
  "02-内容单元库/观点单元",
  "02-内容单元库/案例单元",
  "02-内容单元库/方案单元",
];
const ASSEMBLY_DIR = "06-选题装配";
const OUTPUT = "03-处理状态/来源产率报告.md";

// ── helpers ──────────────────────────────────────────────────────────────────

function parseFrontmatter(content) {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const fm = {};
  let currentKey = null;
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(\w[\w_-]*)\s*:\s*(.+)/);
    if (kv) {
      currentKey = kv[1].trim();
      fm[currentKey] = kv[2].trim();
    } else if (currentKey && line.match(/^\s+-\s+/)) {
      fm[currentKey] += " " + line.trim();
    }
  }
  return fm;
}

function extractRelationshipTargets(fm) {
  const rel = fm.relationships || "";
  if (!rel || rel === "[]") return [];
  const targets = [];
  const re = /target:\s*(\S+)/g;
  let match;
  while ((match = re.exec(rel)) !== null) {
    targets.push(match[1]);
  }
  return targets;
}

function loadUnits() {
  const units = [];
  for (const dir of UNIT_DIRS) {
    const absDir = path.join(ROOT, dir);
    if (!fs.existsSync(absDir)) continue;
    for (const f of fs.readdirSync(absDir).filter((f) => f.endsWith(".md"))) {
      const content = fs.readFileSync(path.join(absDir, f), "utf-8");
      const fm = parseFrontmatter(content);
      units.push({
        file: f,
        id: fm.id || "",
        title: fm.title || f,
        type: path.basename(dir),
        source_documents: (fm.source_documents || "").replace(/[\[\]]/g, "").split(/[,，]\s*/).filter(Boolean),
        relationships: extractRelationshipTargets(fm),
      });
    }
  }
  return units;
}

function loadAssemblyRefs() {
  const absDir = path.join(ROOT, ASSEMBLY_DIR);
  if (!fs.existsSync(absDir)) return new Set();
  const refs = new Set();
  for (const f of fs.readdirSync(absDir).filter((f) => f.endsWith(".md"))) {
    const content = fs.readFileSync(path.join(absDir, f), "utf-8");
    // extract [[wikilinks]] that reference unit IDs
    const re = /\[\[([A-Z]{3}-\d{8}-\d+[^\]]*)\]\]/g;
    let match;
    while ((match = re.exec(content)) !== null) {
      // extract just the ID part
      const idMatch = match[1].match(/^([A-Z]{3}-\d{8}-\d+)/);
      if (idMatch) refs.add(idMatch[1]);
    }
  }
  return refs;
}

// ── analysis ─────────────────────────────────────────────────────────────────

function analyzeYield(units, assemblyRefs) {
  const sourceMap = new Map(); // sourceId -> { units, relationships, assemblies }

  for (const u of units) {
    for (const src of u.source_documents) {
      if (!src || src === "SRC-*") continue;
      if (!sourceMap.has(src)) {
        sourceMap.set(src, { units: [], totalRels: 0, totalAssemblies: 0 });
      }
      const entry = sourceMap.get(src);
      entry.units.push(u);
      entry.totalRels += u.relationships.length;
      if (assemblyRefs.has(u.id)) entry.totalAssemblies++;
    }
  }

  // calculate yield score
  const results = [];
  for (const [src, data] of sourceMap) {
    const yield_score = data.units.length + data.totalRels * 2 + data.totalAssemblies * 3;
    results.push({
      source: src,
      unitCount: data.units.length,
      relCount: data.totalRels,
      assemblyCount: data.totalAssemblies,
      yield_score,
      units: data.units,
    });
  }

  return results.sort((a, b) => b.yield_score - a.yield_score);
}

// ── output ───────────────────────────────────────────────────────────────────

function formatOutput(results) {
  const lines = [
    "# 来源产率报告",
    "",
    `> 生成时间：${new Date().toISOString().slice(0, 10)}`,
    `> 分析来源：${results.length} 个`,
    "",
    "产率 = 单元数 + 关系数×2 + 装配引用数×3",
    "",
    "---",
    "",
  ];

  if (results.length === 0) {
    lines.push("没有找到有效的来源数据。请检查 `source_documents` 字段是否已填写。");
    return lines.join("\n");
  }

  // top sources
  const top = results.filter((r) => r.yield_score >= 5);
  const mid = results.filter((r) => r.yield_score >= 1 && r.yield_score < 5);
  const dead = results.filter((r) => r.yield_score < 1);

  if (top.length > 0) {
    lines.push("## 高产来源");
    lines.push("");
    for (const r of top) {
      lines.push(`### ${r.source}（产率 ${r.yield_score}）`);
      lines.push("");
      lines.push(`- 单元：${r.unitCount} 个`);
      lines.push(`- 关系：${r.relCount} 条`);
      lines.push(`- 装配引用：${r.assemblyCount} 次`);
      lines.push("");
    }
  }

  if (mid.length > 0) {
    lines.push("## 中等产率来源");
    lines.push("");
    for (const r of mid) {
      lines.push(`- ${r.source}：${r.unitCount} 单元，${r.relCount} 关系，产率 ${r.yield_score}`);
    }
    lines.push("");
  }

  if (dead.length > 0) {
    lines.push("## 死重来源（产率 < 1）");
    lines.push("");
    lines.push("这些来源产出了单元，但几乎没有关系和装配引用。");
    lines.push("");
    for (const r of dead) {
      lines.push(`- ${r.source}：${r.unitCount} 单元，${r.relCount} 关系`);
    }
    lines.push("");
  }

  // insight
  lines.push("## 洞察");
  lines.push("");
  if (top.length > 0) {
    lines.push("高产来源的共同特征：它们命名了一个结构性张力（如「努力→孤独」「做题家→黄毛」）。");
    lines.push("产出事件描述但没有命名张力的来源，往往产出自闭的单元。");
  }
  lines.push("");

  return lines.join("\n");
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log(`
来源产率分析 — 哪些原始文章产出了最多可复用单元

用法:
  node source-yield.js

输出: 03-处理状态/来源产率报告.md
`);
    return;
  }

  console.log("📊 来源产率分析启动...");
  const units = loadUnits();
  console.log(`  已加载 ${units.length} 个内容单元`);

  const assemblyRefs = loadAssemblyRefs();
  console.log(`  装配引用：${assemblyRefs.size} 个单元被引用`);

  const results = analyzeYield(units, assemblyRefs);
  console.log(`  分析 ${results.length} 个来源`);

  const output = formatOutput(results);
  const outPath = path.join(ROOT, OUTPUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, output, "utf-8");
  console.log(`✅ 输出到 ${OUTPUT}`);
}

main();
