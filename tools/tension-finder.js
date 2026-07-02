#!/usr/bin/env node

/**
 * tension-finder.js — 张力发现
 *
 * 扫描所有观点单元，找到隐含的逻辑矛盾——
 * 那些没有显式标记为「冲突」但实际上对立的观点。
 *
 * 用法:
 *   node tension-finder.js
 *   node tension-finder.js --threshold 0.3
 */

const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const UNIT_DIR = "02-内容单元库/观点单元";
const OUTPUT = "03-处理状态/张力报告.md";

// ── helpers ──────────────────────────────────────────────────────────────────

function parseFrontmatter(content) {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const fm = {};
  const block = m[1];
  // handle multi-line fields
  let currentKey = null;
  for (const line of block.split("\n")) {
    const kv = line.match(/^(\w[\w_-]*)\s*:\s*(.+)/);
    if (kv) {
      currentKey = kv[1].trim();
      fm[currentKey] = kv[2].trim();
    } else if (currentKey && line.match(/^\s+-\s+/)) {
      // list item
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

function loadOpinions() {
  const absDir = path.join(ROOT, UNIT_DIR);
  if (!fs.existsSync(absDir)) {
    console.log(`⚠ 目录不存在: ${UNIT_DIR}`);
    return [];
  }
  const opinions = [];
  for (const f of fs.readdirSync(absDir).filter((f) => f.endsWith(".md"))) {
    const content = fs.readFileSync(path.join(absDir, f), "utf-8");
    const fm = parseFrontmatter(content);
    opinions.push({
      file: f,
      id: fm.id || "",
      title: fm.title || f,
      core_claim: fm.core_claim || "",
      themes: (fm.themes || "").replace(/[\[\]]/g, "").split(/[,，]\s*/).filter(Boolean),
      relationships: extractRelationshipTargets(fm),
      keywords: (fm.keywords || "").replace(/[\[\]]/g, "").split(/[,，]\s*/).filter(Boolean),
    });
  }
  return opinions;
}

// ── tension detection ────────────────────────────────────────────────────────

// Simple keyword-based tension detection
// Looks for opinion pairs that:
// 1. Share themes or keywords
// 2. Have opposing semantic signals
// 3. Have NO existing relationship

const OPPOSING_PAIRS = [
  ["个体", "结构"],
  ["个人", "系统"],
  ["自由", "控制"],
  ["努力", "无用"],
  ["有效", "无效"],
  ["应该", "不应该"],
  ["必要", "多余"],
  ["进步", "退步"],
  ["成功", "失败"],
  ["主动", "被动"],
  ["选择", "被迫"],
  ["真实", "虚假"],
  ["理性", "感性"],
  ["乐观", "悲观"],
  ["积极", "消极"],
  ["独立", "依赖"],
  ["创新", "守旧"],
  ["开放", "封闭"],
  ["躺平", "奋斗"],
  ["内卷", "反内卷"],
];

function hasOpposingSignal(claim1, claim2) {
  const c1 = claim1.toLowerCase();
  const c2 = claim2.toLowerCase();
  for (const [a, b] of OPPOSING_PAIRS) {
    if ((c1.includes(a) && c2.includes(b)) || (c1.includes(b) && c2.includes(a))) {
      return true;
    }
  }
  return false;
}

function sharedElements(op1, op2) {
  const shared = [];
  // shared themes
  for (const t of op1.themes) {
    if (t && op2.themes.includes(t)) shared.push(`主题:${t}`);
  }
  // shared keywords
  for (const k of op1.keywords) {
    if (k && op2.keywords.includes(k)) shared.push(`关键词:${k}`);
  }
  return shared;
}

function isRelated(op1, op2) {
  return op1.relationships.includes(op2.id) || op2.relationships.includes(op1.id);
}

function findTensions(opinions, threshold) {
  const tensions = [];

  for (let i = 0; i < opinions.length; i++) {
    for (let j = i + 1; j < opinions.length; j++) {
      const a = opinions[i];
      const b = opinions[j];

      // skip if already related
      if (isRelated(a, b)) continue;

      // skip if no claim
      if (!a.core_claim || !b.core_claim) continue;

      const shared = sharedElements(a, b);
      const opposing = hasOpposingSignal(a.core_claim, b.core_claim);

      // tension score: shared themes/keywords + opposing signals
      const score = (shared.length * 0.3) + (opposing ? 0.7 : 0);

      if (score >= threshold) {
        tensions.push({
          unit1: a,
          unit2: b,
          shared,
          opposing,
          score,
        });
      }
    }
  }

  return tensions.sort((a, b) => b.score - a.score);
}

// ── output ───────────────────────────────────────────────────────────────────

function formatOutput(tensions) {
  const lines = [
    "# 张力报告",
    "",
    `> 生成时间：${new Date().toISOString().slice(0, 10)}`,
    `> 发现张力：${tensions.length} 对`,
    "",
    "这些是内容单元库中隐含的逻辑矛盾——没有显式标记为「冲突」，但实际上存在观点张力。",
    "未解决的张力是最好的文章种子。",
    "",
    "---",
    "",
  ];

  if (tensions.length === 0) {
    lines.push("当前没有发现隐含张力。这可能意味着：");
    lines.push("- 观点单元之间高度一致");
    lines.push("- 已有的「冲突」关系已经覆盖了主要张力");
    lines.push("- 需要扩充更多不同角度的观点单元");
    lines.push("");
    return lines.join("\n");
  }

  for (let i = 0; i < tensions.length; i++) {
    const t = tensions[i];
    lines.push(`## 张力 ${i + 1}（得分 ${t.score.toFixed(1)}）`);
    lines.push("");
    lines.push(`**观点 A** \`${t.unit1.id}\`：${t.unit1.core_claim}`);
    lines.push(`**观点 B** \`${t.unit2.id}\`：${t.unit2.core_claim}`);
    lines.push("");
    if (t.shared.length) {
      lines.push(`**共同域**：${t.shared.join("、")}`);
      lines.push("");
    }
    if (t.opposing) {
      lines.push("**对立信号**：两个观点在语义上直接对立。");
      lines.push("");
    }
    lines.push("**可能的文章种子：**");
    lines.push("");
    lines.push(`> 「${t.unit1.title}」说 ${t.unit1.core_claim.slice(0, 50)}...`);
    lines.push(`> 「${t.unit2.title}」说 ${t.unit2.core_claim.slice(0, 50)}...`);
    lines.push(`> 谁对？还是两个都不完整？`);
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  lines.push("## 下一步");
  lines.push("");
  lines.push("挑一对最让你不舒服的张力——不舒服说明它触到了你的真实认知边界。");
  lines.push("围绕这对张力写一篇 QST（问题单元），然后装配一个选题。");
  lines.push("");

  return lines.join("\n");
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);
  let threshold = 0.3;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--threshold" && args[i + 1]) threshold = parseFloat(args[++i]);
    if (args[i] === "--help") {
      console.log(`
张力发现 — 找到观点单元中隐含的逻辑矛盾

用法:
  node tension-finder.js                      # 默认阈值 0.3
  node tension-finder.js --threshold 0.5      # 更严格的匹配

输出: 03-处理状态/张力报告.md
`);
      return;
    }
  }

  console.log("🔍 张力发现启动...");
  const opinions = loadOpinions();
  console.log(`  已加载 ${opinions.length} 个观点单元`);

  const tensions = findTensions(opinions, threshold);
  console.log(`  发现 ${tensions.length} 对隐含张力`);

  const output = formatOutput(tensions);
  const outPath = path.join(ROOT, OUTPUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, output, "utf-8");
  console.log(`✅ 输出到 ${OUTPUT}`);
}

main();
