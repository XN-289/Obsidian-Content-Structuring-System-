#!/usr/bin/env node

/**
 * serendipity-feed.js — 随机漫步
 *
 * 从一个随机单元出发，沿最弱关系走 5 步，
 * 发现意想不到的内容连接。
 *
 * 用法:
 *   node serendipity-feed.js
 *   node serendipity-feed.js --start QST-20260603-001
 *   node serendipity-feed.js --hops 7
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
const OUTPUT = "03-处理状态/随机漫步.md";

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

function extractRelationships(fm) {
  const rel = fm.relationships || "";
  if (!rel || rel === "[]") return [];
  const rels = [];
  const re = /type:\s*(\S+)[\s\S]*?target:\s*(\S+)/g;
  let match;
  while ((match = re.exec(rel)) !== null) {
    rels.push({ type: match[1], target: match[2] });
  }
  return rels;
}

function loadAllUnits() {
  const units = new Map();
  for (const dir of UNIT_DIRS) {
    const absDir = path.join(ROOT, dir);
    if (!fs.existsSync(absDir)) continue;
    for (const f of fs.readdirSync(absDir).filter((f) => f.endsWith(".md"))) {
      const content = fs.readFileSync(path.join(absDir, f), "utf-8");
      const fm = parseFrontmatter(content);
      const id = fm.id || f.replace(".md", "");
      units.set(id, {
        file: f,
        id,
        title: fm.title || f,
        type: path.basename(dir),
        themes: (fm.themes || "").replace(/[\[\]]/g, "").split(/[,，]\s*/).filter(Boolean),
        relationships: extractRelationships(fm),
        core_claim: fm.core_claim || fm.concept_definition || fm.question_text || fm.case_summary || "",
      });
    }
  }
  return units;
}

function buildGraph(units) {
  const graph = new Map();
  for (const [id, unit] of units) {
    const edges = [];
    for (const rel of unit.relationships) {
      if (units.has(rel.target)) {
        edges.push({ target: rel.target, type: rel.type });
      }
    }
    graph.set(id, edges);
  }
  return graph;
}

// ── random walk ──────────────────────────────────────────────────────────────

function randomWalk(units, graph, startId, hops) {
  const visited = [];
  let current = startId;

  for (let i = 0; i < hops; i++) {
    const unit = units.get(current);
    if (!unit) break;
    visited.push(unit);

    const edges = graph.get(current) || [];
    if (edges.length === 0) break;

    // pick the least common relationship type (serendipity)
    const typeCounts = {};
    for (const e of edges) {
      typeCounts[e.type] = (typeCounts[e.type] || 0) + 1;
    }
    // prefer rarer relationship types
    const sorted = edges.sort((a, b) => (typeCounts[a.type] || 0) - (typeCounts[b.type] || 0));
    const next = sorted[0];
    current = next.target;
  }

  return visited;
}

function findWeakestStart(units, graph) {
  // start from a unit with fewest relationships (the lonely node)
  let minEdges = Infinity;
  let candidates = [];
  for (const [id, edges] of graph) {
    if (edges.length < minEdges) {
      minEdges = edges.length;
      candidates = [id];
    } else if (edges.length === minEdges) {
      candidates.push(id);
    }
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

// ── output ───────────────────────────────────────────────────────────────────

function formatOutput(path_units) {
  const lines = [
    "# 随机漫步",
    "",
    `> 生成时间：${new Date().toISOString().slice(0, 10)}`,
    `> 路径长度：${path_units.length} 步`,
    "",
    "从一个孤立节点出发，沿最弱关系走，发现意想不到的连接。",
    "",
    "---",
    "",
    "## 路径",
    "",
  ];

  for (let i = 0; i < path_units.length; i++) {
    const u = path_units[i];
    const prefix = i === 0 ? "🚀" : i === path_units.length - 1 ? "🎯" : "→";
    const typeMap = { "问题单元": "QST", "概念单元": "CON", "观点单元": "OPI", "案例单元": "CAS", "方案单元": "SOL" };
    const shortType = typeMap[u.type] || u.type;
    lines.push(`${prefix} **${shortType}** \`${u.id}\`：${u.title}`);
    if (u.core_claim) {
      lines.push(`  > ${u.core_claim.slice(0, 100)}...`);
    }
    lines.push("");
  }

  if (path_units.length >= 2) {
    const first = path_units[0];
    const last = path_units[path_units.length - 1];
    lines.push("---");
    lines.push("");
    lines.push("## 连接线索");
    lines.push("");
    lines.push(`你从「${first.title}」走到了「${last.title}」。`);
    lines.push("");
    lines.push("这两个看似无关的节点之间，可能存在一篇文章。");
    lines.push(`试着写一篇从「${first.title}」出发、以「${last.title}」结尾的文章。`);
    lines.push("");
  }

  return lines.join("\n");
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);
  let startId = null;
  let hops = 5;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--start" && args[i + 1]) startId = args[++i];
    if (args[i] === "--hops" && args[i + 1]) hops = parseInt(args[++i], 10);
    if (args[i] === "--help") {
      console.log(`
随机漫步 — 从孤立节点出发，沿最弱关系走，发现意外连接

用法:
  node serendipity-feed.js                     # 随机起点
  node serendipity-feed.js --start QST-001     # 指定起点
  node serendipity-feed.js --hops 7            # 走 7 步

输出: 03-处理状态/随机漫步.md
`);
      return;
    }
  }

  console.log("🎲 随机漫步启动...");
  const units = loadAllUnits();
  console.log(`  已加载 ${units.size} 个内容单元`);

  const graph = buildGraph(units);
  console.log(`  构建关系图：${graph.size} 个节点`);

  if (!startId) {
    startId = findWeakestStart(units, graph);
    console.log(`  自动选择起点：${startId}（关系最少的节点）`);
  }

  const path_units = randomWalk(units, graph, startId, hops);
  console.log(`  走了 ${path_units.length} 步`);

  const output = formatOutput(path_units);
  const outPath = path.join(ROOT, OUTPUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, output, "utf-8");
  console.log(`✅ 输出到 ${OUTPUT}`);
}

main();
