#!/usr/bin/env node

/**
 * collision-engine.js — 碰撞引擎
 *
 * 从不同主题域随机配对内容单元，强制合成新问题。
 * 这不是整理已有内容，而是生成不存在的想法。
 *
 * 用法:
 *   node collision-engine.js
 *   node collision-engine.js --theme1 教育 --theme2 劳动 --count 10
 *   node collision-engine.js --random 20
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
const OUTPUT = "03-处理状态/碰撞候选.md";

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

function loadUnits() {
  const units = [];
  for (const dir of UNIT_DIRS) {
    const absDir = path.join(ROOT, dir);
    if (!fs.existsSync(absDir)) continue;
    const typeName = path.basename(dir);
    for (const f of fs.readdirSync(absDir).filter((f) => f.endsWith(".md"))) {
      const content = fs.readFileSync(path.join(absDir, f), "utf-8");
      const fm = parseFrontmatter(content);
      const body = content.replace(/^---\n[\s\S]*?\n---\n?/, "").trim();
      units.push({
        file: f,
        type: typeName,
        id: fm.id || "",
        title: fm.title || f,
        themes: (fm.themes || "").replace(/[\[\]]/g, "").split(/[,，]\s*/).filter(Boolean),
        keywords: (fm.keywords || "").replace(/[\[\]]/g, "").split(/[,，]\s*/).filter(Boolean),
        core_claim: fm.core_claim || "",
        concept_definition: fm.concept_definition || "",
        question_text: fm.question_text || "",
        case_summary: fm.case_summary || "",
        body,
      });
    }
  }
  return units;
}

function groupByTheme(units) {
  const groups = {};
  for (const u of units) {
    for (const t of u.themes) {
      if (!groups[t]) groups[t] = [];
      groups[t].push(u);
    }
  }
  return groups;
}

function pickRandom(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(n, arr.length));
}

function getUnitSummary(u) {
  if (u.core_claim) return u.core_claim;
  if (u.concept_definition) return u.concept_definition;
  if (u.question_text) return u.question_text;
  if (u.case_summary) return u.case_summary;
  // fallback: first 100 chars of body
  return u.body.slice(0, 100).replace(/\n/g, " ") + "...";
}

function getUnitType_zh(type) {
  const map = {
    "问题单元": "问题",
    "概念单元": "概念",
    "观点单元": "观点",
    "案例单元": "案例",
    "方案单元": "方案",
  };
  return map[type] || type;
}

// ── collision logic ──────────────────────────────────────────────────────────

function generateCollisions(units, opts) {
  const { theme1, theme2, count = 10, random = false } = opts;
  const byTheme = groupByTheme(units);
  const themeNames = Object.keys(byTheme);

  if (themeNames.length < 2) {
    console.log("⚠ 主题域不足 2 个，无法碰撞。请先扩充内容单元。");
    return [];
  }

  const collisions = [];
  const used = new Set();

  for (let i = 0; i < count * 3 && collisions.length < count; i++) {
    let t1, t2, u1, u2;

    if (random || (!theme1 && !theme2)) {
      // random pairing from different themes
      const pair = pickRandom(themeNames, 2);
      t1 = pair[0];
      t2 = pair[1];
      if (!t1 || !t2 || t1 === t2) continue;
      u1 = pickRandom(byTheme[t1], 1)[0];
      u2 = pickRandom(byTheme[t2], 1)[0];
    } else {
      // specific theme pairing
      t1 = theme1;
      t2 = theme2;
      const pool1 = byTheme[t1] || [];
      const pool2 = byTheme[t2] || [];
      if (!pool1.length || !pool2.length) {
        console.log(`⚠ 主题「${t1}」或「${t2}」没有足够单元。`);
        break;
      }
      u1 = pickRandom(pool1, 1)[0];
      u2 = pickRandom(pool2, 1)[0];
    }

    if (!u1 || !u2) continue;
    const key = `${u1.id}-${u2.id}`;
    if (used.has(key)) continue;
    used.add(key);

    const summary1 = getUnitSummary(u1);
    const summary2 = getUnitSummary(u2);
    const type1 = getUnitType_zh(u1.type);
    const type2 = getUnitType_zh(u2.type);

    // generate collision prompts
    const prompts = [
      `如果把「${summary1}」这个${type1}，放到「${u2.title}」的语境里，会产生什么新问题？`,
      `「${u1.title}」和「${u2.title}」看似无关，但它们共同指向什么更深层的东西？`,
      `假设 ${summary1}，那么对于「${u2.title}」所描述的场景，会发生什么？`,
    ];

    collisions.push({
      unit1: u1,
      unit2: u2,
      theme1: t1,
      theme2: t2,
      prompts,
    });
  }

  return collisions;
}

// ── output ───────────────────────────────────────────────────────────────────

function formatOutput(collisions) {
  const lines = [
    "# 碰撞候选",
    "",
    `> 生成时间：${new Date().toISOString().slice(0, 10)}`,
    `> 碰撞对数：${collisions.length}`,
    "",
    "这些是从未出现在任何文章中的新问题种子。每个碰撞对来自两个不同主题域的内容单元。",
    "",
    "---",
    "",
  ];

  for (let i = 0; i < collisions.length; i++) {
    const c = collisions[i];
    lines.push(`## 碰撞 ${i + 1}: ${c.unit1.title} × ${c.unit2.title}`);
    lines.push("");
    lines.push(`- **${getUnitType_zh(c.unit1.type)}** [${c.theme1}] \`${c.unit1.id}\`：${getUnitSummary(c.unit1)}`);
    lines.push(`- **${getUnitType_zh(c.unit2.type)}** [${c.theme2}] \`${c.unit2.id}\`：${getUnitSummary(c.unit2)}`);
    lines.push("");
    lines.push("**碰撞问题：**");
    lines.push("");
    for (const p of c.prompts) {
      lines.push(`- ${p}`);
    }
    lines.push("");
    lines.push("---");
    lines.push("");
  }

  lines.push("## 下一步");
  lines.push("");
  lines.push("从上面挑 1-2 个最有感觉的碰撞问题，发展成完整的 QST（问题单元）。");
  lines.push("然后围绕这个问题，从现有单元库中装配一个选题。");
  lines.push("");

  return lines.join("\n");
}

// ── main ─────────────────────────────────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);
  const opts = {
    theme1: null,
    theme2: null,
    count: 10,
    random: false,
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--theme1" && args[i + 1]) opts.theme1 = args[++i];
    if (args[i] === "--theme2" && args[i + 1]) opts.theme2 = args[++i];
    if (args[i] === "--count" && args[i + 1]) opts.count = parseInt(args[++i], 10);
    if (args[i] === "--random") opts.random = true;
    if (args[i] === "--help") {
      console.log(`
碰撞引擎 — 从不同主题域配对单元，生成新问题种子

用法:
  node collision-engine.js                         # 随机碰撞 10 对
  node collision-engine.js --random --count 20     # 随机碰撞 20 对
  node collision-engine.js --theme1 教育 --theme2 劳动  # 指定主题碰撞

输出: 03-处理状态/碰撞候选.md
`);
      return;
    }
  }

  console.log("⚡ 碰撞引擎启动...");
  const units = loadUnits();
  console.log(`  已加载 ${units.length} 个内容单元`);

  const byTheme = groupByTheme(units);
  console.log(`  发现 ${Object.keys(byTheme).length} 个主题域`);

  const collisions = generateCollisions(units, opts);
  console.log(`  生成 ${collisions.length} 个碰撞对`);

  if (collisions.length === 0) {
    console.log("⚠ 没有生成碰撞候选。请检查内容单元是否足够且有主题标注。");
    return;
  }

  const output = formatOutput(collisions);
  const outPath = path.join(ROOT, OUTPUT);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, output, "utf-8");
  console.log(`✅ 输出到 ${OUTPUT}`);
}

main();
