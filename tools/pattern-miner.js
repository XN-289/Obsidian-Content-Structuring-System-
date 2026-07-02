#!/usr/bin/env node

/**
 * pattern-miner.js — 论证模式挖掘
 *
 * 分析观点单元的论证结构，识别你最常用和最少用的论证模式。
 *
 * 用法:
 *   node pattern-miner.js
 */

const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const UNIT_DIR = "02-内容单元库/观点单元";
const OUTPUT = "03-处理状态/论证模式报告.md";

// ── helpers ──────────────────────────────────────────────────────────────────

function parseFrontmatter(content) {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return {};
  const fm = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(\w[\w_-]*)\s*:\s*(.+)/);
    if (kv) fm[kv[1].trim()] = kv[2].trim();
  }
  return fm;
}

function loadOpinions() {
  const absDir = path.join(ROOT, UNIT_DIR);
  if (!fs.existsSync(absDir)) return [];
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
    });
  }
  return opinions;
}

// ── pattern definitions ──────────────────────────────────────────────────────

const PATTERNS = [
  {
    id: "reframe",
    name: "重新定义",
    desc: "X 其实是 Y",
    examples: ["其实是", "本质上是", "不过是", "说到底是"],
    hint: "把一个常见概念重新定义为另一个东西",
  },
  {
    id: "root_cause",
    name: "深层归因",
    desc: "真正的原因不是 X，而是 Y",
    examples: ["真正的原因", "根源在于", "问题不在于", "本质原因"],
    hint: "把表面原因替换为结构性原因",
  },
  {
    id: "inversion",
    name: "语义翻转",
    desc: "我们以为 X 意味着 Y，但它实际上意味着 Z",
    examples: ["不是…而是", "看似…实则", "表面上…实际上"],
    hint: "挑战一个词的通常含义",
  },
  {
    id: "irony",
    name: "反讽结构",
    desc: "X 本该 Y，结果却 Z",
    examples: ["本该", "结果却", "反而", "讽刺的是"],
    hint: "指出意图和结果之间的反差",
  },
  {
    id: "synthesis",
    name: "综合超越",
    desc: "A 和 B 都不完整，真正的答案是 C",
    examples: ["都不对", "都片面", "第三种", "真正的答案"],
    hint: "超越对立双方，提出第三条路",
  },
  {
    id: "scale_shift",
    name: "尺度切换",
    desc: "从个体看是 X，从系统看是 Y",
    examples: ["从个人角度", "从系统角度", "宏观来看", "微观来看"],
    hint: "用不同分析尺度得出不同结论",
  },
  {
    id: "temporal_shift",
    name: "时间切换",
    desc: "短期看是 X，长期看是 Y",
    examples: ["短期", "长期", "当下", "长远来看"],
    hint: "用时间维度重新审视判断",
  },
  {
    id: "boundary_test",
    name: "边界检验",
    desc: "X 在 A 场景成立，在 B 场景不成立",
    examples: ["在…情况下", "当…时", "对于…来说", "边界在于"],
    hint: "指出一个判断的适用边界",
  },
  {
    id: "hidden_cost",
    name: "隐藏代价",
    desc: "X 看起来免费，但你付出的代价是 Y",
    examples: ["代价是", "代价在于", "你失去的", "隐藏成本"],
    hint: "揭示一个选择的隐性成本",
  },
  {
    id: "counter_intuitive",
    name: "反直觉",
    desc: "看起来 X，但数据/事实表明 Y",
    examples: ["反直觉", "出乎意料", "你可能想不到", "令人意外"],
    hint: "用证据推翻直觉判断",
  },
];

// ── pattern matching ─────────────────────────────────────────────────────────

function matchPatterns(claim) {
  const matched = [];
  for (const p of PATTERNS) {
    for (const keyword of p.examples) {
      if (claim.includes(keyword)) {
        matched.push(p);
        break;
      }
    }
  }
  return matched;
}

function analyzeOpinions(opinions) {
  const patternCounts = {};
  const patternUnits = {};
  for (const p of PATTERNS) {
    patternCounts[p.id] = 0;
    patternUnits[p.id] = [];
  }

  const unmatched = [];

  for (const op of opinions) {
    if (!op.core_claim) continue;
    const matched = matchPatterns(op.core_claim);
    if (matched.length === 0) {
      unmatched.push(op);
    } else {
      for (const p of matched) {
        patternCounts[p.id]++;
        patternUnits[p.id].push(op);
      }
    }
  }

  return { patternCounts, patternUnits, unmatched };
}

// ── output ───────────────────────────────────────────────────────────────────

function formatOutput(analysis, totalCount) {
  const { patternCounts, patternUnits, unmatched } = analysis;
  const lines = [
    "# 论证模式报告",
    "",
    `> 生成时间：${new Date().toISOString().slice(0, 10)}`,
    `> 分析观点单元：${totalCount} 个`,
    "",
    "这份报告分析你的论证习惯——你最常用哪些论证结构，哪些很少用。",
    "",
    "---",
    "",
  ];

  // sort by count descending
  const sorted = PATTERNS.map((p) => ({
    ...p,
    count: patternCounts[p.id],
    pct: totalCount > 0 ? ((patternCounts[p.id] / totalCount) * 100).toFixed(0) : 0,
  })).sort((a, b) => b.count - a.count);

  // dominant patterns
  const dominant = sorted.filter((p) => p.count >= 5);
  const rare = sorted.filter((p) => p.count > 0 && p.count < 5);
  const unused = sorted.filter((p) => p.count === 0);

  if (dominant.length > 0) {
    lines.push("## 你的主力模式（≥5 次）");
    lines.push("");
    for (const p of dominant) {
      lines.push(`### ${p.name}：${p.desc}（${p.count} 次，${p.pct}%）`);
      lines.push("");
      lines.push(`> ${p.hint}`);
      lines.push("");
      // show 3 examples
      const examples = patternUnits[p.id].slice(0, 3);
      for (const ex of examples) {
        lines.push(`- \`${ex.id}\`：${ex.core_claim.slice(0, 80)}...`);
      }
      lines.push("");
    }
  }

  if (rare.length > 0) {
    lines.push("## 偶尔出现的模式（1-4 次）");
    lines.push("");
    for (const p of rare) {
      lines.push(`- **${p.name}**（${p.count} 次）：${p.desc} — ${p.hint}`);
    }
    lines.push("");
  }

  if (unused.length > 0) {
    lines.push("## 你从未使用的模式");
    lines.push("");
    lines.push("这些模式你一篇都没用过。不是说一定要用，但它们代表你尚未探索的论证路径。");
    lines.push("");
    for (const p of unused) {
      lines.push(`- **${p.name}**：${p.desc} — ${p.hint}`);
    }
    lines.push("");
  }

  // unmatched
  if (unmatched.length > 0) {
    lines.push("## 未匹配任何模式的观点");
    lines.push("");
    lines.push(`${unmatched.length} 个观点单元没有匹配到任何已知论证模式。这可能意味着：`);
    lines.push("- 你用了独特的论证结构（好事）");
    lines.push("- 核心判断写得太简略，需要扩充");
    lines.push("");
    for (const ex of unmatched.slice(0, 5)) {
      lines.push(`- \`${ex.id}\`：${ex.core_claim.slice(0, 60)}...`);
    }
    if (unmatched.length > 5) {
      lines.push(`- ...还有 ${unmatched.length - 5} 个`);
    }
    lines.push("");
  }

  // recommendation
  lines.push("## 建议");
  lines.push("");
  if (dominant.length > 0) {
    lines.push(`你的主力模式是「${dominant[0].name}」，用了 ${dominant[0].count} 次。`);
  }
  if (unused.length > 0) {
    lines.push(`你从未用过「${unused[0].name}」模式（${unused[0].desc}）。`);
    lines.push(`试试用这个结构写一个新观点：${unused[0].hint}。`);
  }
  lines.push("");

  return lines.join("\n");
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log(`
论证模式挖掘 — 分析你的论证结构习惯

用法:
  node pattern-miner.js

输出: 03-处理状态/论证模式报告.md
`);
    return;
  }

  console.log("🔬 论证模式挖掘启动...");
  const opinions = loadOpinions();
  console.log(`  已加载 ${opinions.length} 个观点单元`);

  const analysis = analyzeOpinions(opinions);
  console.log(`  匹配到 ${opinions.length - analysis.unmatched.length} 个观点`);
  console.log(`  ${analysis.unmatched.length} 个观点未匹配任何模式`);

  const output = formatOutput(analysis, opinions.length);
  const outPath = path.join(ROOT, OUTPUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, output, "utf-8");
  console.log(`✅ 输出到 ${OUTPUT}`);
}

main();
