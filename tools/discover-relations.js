#!/usr/bin/env node

/**
 * discover-relations.js
 * 自动发现内容单元之间的候选关系
 *
 * 用法：node 07-脚本与工具/discover-relations.js
 */

const fs = require("fs");
const path = require("path");

const root = path.resolve(process.cwd());
const unitRoot = path.join(root, "02-内容单元库");
const statusRoot = path.join(root, "03-处理状态");

// 包含全部 7 种单元类型（感受单元、观察单元暂未创建目录，脚本会自动跳过）
const typeDirs = {
  QST: "问题单元",
  CON: "概念单元",
  OPI: "观点单元",
  CAS: "案例单元",
  SOL: "方案单元",
  FEL: "感受单元",
  OBS: "观察单元",
};

// ── 文件读取工具函数（与 smart-assemble.js 保持一致）────────────────────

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
  const match = frontmatter.match(
    new RegExp(`^${field}:\\n((?:\\s+-\\s+.+\\n?)*)`, "m")
  );
  if (!match) return [];
  return match[1]
    .split("\n")
    .map((l) => l.trim().replace(/^- /, "").trim())
    .filter(Boolean);
}

// ── 加载全部内容单元 ────────────────────────────────────────────────────

function loadAllUnits() {
  const units = [];
  for (const [prefix, dir] of Object.entries(typeDirs)) {
    const unitDir = path.join(unitRoot, dir);
    const files = walkMd(unitDir);
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const fm = readFrontmatter(content);
      const relPath = path.relative(root, file).replaceAll(path.sep, "/");

      units.push({
        prefix,
        file,
        relPath,
        basename: path.basename(file, ".md"),
        id: getFM(fm, "id"),
        title: getFM(fm, "title"),
        themes: getListFM(fm, "themes"),
        keywords: getListFM(fm, "keywords"),
        source_documents: getListFM(fm, "source_documents"),
        emotional_tone: getFM(fm, "emotional_tone"),
        article_intent: getFM(fm, "article_intent"),
        source_article_title: getFM(fm, "source_article_title"),
        // 用于判断情绪强度
        narrative_position: getFM(fm, "narrative_position"),
      });
    }
  }
  return units;
}

// ── 评分逻辑 ────────────────────────────────────────────────────────────

/**
 * 将中文引号统一为 ASCII 引号，避免同一文章因引号风格不同而被误判为不同文章
 */
function normalizeQuotes(s) {
  return s.replace(/[“”‘’]/g, (ch) => {
    if (ch === "“" || ch === "”") return '"';
    return "'";
  });
}

/**
 * 判断两个单元是否来自同一篇文章
 */
function isSameArticle(a, b) {
  // 优先用 source_article_title 判断（归一化引号后比较）
  if (a.source_article_title && b.source_article_title) {
    const na = normalizeQuotes(a.source_article_title);
    const nb = normalizeQuotes(b.source_article_title);
    if (na === nb) return true;
  }
  // 退而求其次，比较 source_documents 列表
  const setA = new Set(a.source_documents.map(normalizeQuotes));
  return b.source_documents.some((d) => setA.has(normalizeQuotes(d)));
}

/**
 * 计算共享主题列表
 */
function sharedThemes(a, b) {
  const setA = new Set(a.themes.map((t) => t.toLowerCase()));
  return b.themes.filter((t) => setA.has(t.toLowerCase()));
}

/**
 * 计算共享关键词列表
 */
function sharedKeywords(a, b) {
  const setA = new Set(a.keywords.map((k) => k.toLowerCase()));
  return b.keywords.filter((k) => setA.has(k.toLowerCase()));
}

/**
 * 情绪强度等级（用于判断递进关系）
 * 数值越大越强烈
 */
const EMOTION_INTENSITY = {
  冷静: 1,
  客观: 1,
  理性: 1,
  幽默: 2,
  共情: 3,
  愤怒: 5,
  悲伤: 4,
  焦虑: 4,
  希望: 3,
  讽刺: 4,
  无奈: 3,
  担忧: 4,
};

function emotionIntensity(tone) {
  return EMOTION_INTENSITY[tone] || 2;
}

/**
 * 计算两个单元之间的关系分数
 */
function computeScore(a, b) {
  let score = 0;

  // 共享主题 — 每个 5 分
  const themes = sharedThemes(a, b);
  score += themes.length * 5;

  // 共享关键词 — 每个 3 分
  const keywords = sharedKeywords(a, b);
  score += keywords.length * 3;

  // 同源文章 — 10 分（但会被过滤掉，这里仍计算用于排序参考）
  if (isSameArticle(a, b)) {
    score += 10;
  }

  // 同情绪基调 — 2 分
  if (
    a.emotional_tone &&
    b.emotional_tone &&
    a.emotional_tone === b.emotional_tone
  ) {
    score += 2;
  }

  // 同文章意图 — 2 分
  if (
    a.article_intent &&
    b.article_intent &&
    a.article_intent === b.article_intent
  ) {
    score += 2;
  }

  // 跨类型 + 不同文章 的加分 — 5 分
  if (a.prefix !== b.prefix && !isSameArticle(a, b)) {
    score += 5;
  }

  return score;
}

// ── 关系类型推断 ────────────────────────────────────────────────────────

/**
 * 推断两个单元之间的关系类型
 * 返回关系标签字符串
 */
function inferRelationType(a, b) {
  const themes = sharedThemes(a, b);
  const keywords = sharedKeywords(a, b);
  const sameArticle = isSameArticle(a, b);

  // 确保方向一致性：按类型排序，使 CON→OPI 而非 OPI→CON
  // 排序键：类型的优先级
  const typeOrder = { QST: 0, CON: 1, OPI: 2, CAS: 3, SOL: 4, FEL: 5, OBS: 6 };
  let first = a;
  let second = b;
  if ((typeOrder[a.prefix] || 99) > (typeOrder[b.prefix] || 99)) {
    first = b;
    second = a;
  }

  // CON → OPI: "解释"
  if (first.prefix === "CON" && second.prefix === "OPI") {
    return "解释";
  }

  // CAS → OPI: "证明"
  if (first.prefix === "CAS" && second.prefix === "OPI") {
    return "证明";
  }

  // QST → OPI: "回应"
  if (first.prefix === "QST" && second.prefix === "OPI") {
    return "回应";
  }

  // OPI ↔ OPI
  if (a.prefix === "OPI" && b.prefix === "OPI") {
    // 检查是否有关键词冲突（不共享关键词但共享主题 = 不同角度）
    if (keywords.length === 0 && themes.length > 0) {
      return "切面";
    }
    // 共享关键词较少但有共享主题，也可能切面
    if (themes.length > 0 && keywords.length <= 1) {
      return "切面";
    }
    // 关键词差异大 = 冲突
    if (keywords.length >= 1) {
      // 检查是否有明显对立的关键词（简单启发式）
      const kwSetA = new Set(a.keywords.map((k) => k.toLowerCase()));
      const kwSetB = new Set(b.keywords.map((k) => k.toLowerCase()));
      const uniqueToA = a.keywords.filter((k) => !kwSetB.has(k.toLowerCase()));
      const uniqueToB = b.keywords.filter((k) => !kwSetA.has(k.toLowerCase()));
      if (uniqueToA.length >= 2 && uniqueToB.length >= 2 && themes.length > 0) {
        return "冲突";
      }
    }
    // 默认切面
    if (themes.length > 0) {
      return "切面";
    }
  }

  // 同主题、不同情绪基调 — "共振"
  if (themes.length > 0 && a.emotional_tone && b.emotional_tone && a.emotional_tone !== b.emotional_tone) {
    return "共振";
  }

  // 同主题、一方情绪更极端 — "递进"
  if (themes.length > 0 && a.emotional_tone && b.emotional_tone) {
    const intensityA = emotionIntensity(a.emotional_tone);
    const intensityB = emotionIntensity(b.emotional_tone);
    if (Math.abs(intensityA - intensityB) >= 2) {
      return "递进";
    }
  }

  // 同类型之间
  if (a.prefix === b.prefix && themes.length > 0) {
    return "切面";
  }

  // 跨类型通用
  if (a.prefix !== b.prefix && themes.length > 0) {
    return "关联";
  }

  // 兜底
  return "关联";
}

// ── 主流程 ──────────────────────────────────────────────────────────────

function main() {
  console.log("正在加载内容单元...");
  const units = loadAllUnits();
  console.log(`共加载 ${units.length} 个内容单元`);

  if (units.length < 2) {
    console.log("单元数量不足，无法生成关系。");
    process.exit(0);
  }

  // 计算所有配对
  console.log("正在计算配对关系...");
  const pairs = [];
  const totalPairs = (units.length * (units.length - 1)) / 2;
  let computed = 0;

  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      computed++;
      if (computed % 5000 === 0) {
        process.stdout.write(`\r  已计算 ${computed.toLocaleString()} / ${totalPairs.toLocaleString()} 对`);
      }

      const a = units[i];
      const b = units[j];

      // 跳过同源文章（同篇文章内的关系已经存在）
      if (isSameArticle(a, b)) continue;

      const score = computeScore(a, b);

      // 只保留分数 >= 8 的配对
      if (score < 8) continue;

      const themes = sharedThemes(a, b);
      const keywords = sharedKeywords(a, b);
      const relationType = inferRelationType(a, b);

      pairs.push({
        a: { id: a.id, title: a.title, prefix: a.prefix, basename: a.basename },
        b: { id: b.id, title: b.title, prefix: b.prefix, basename: b.basename },
        score,
        relationType,
        sharedThemes: themes,
        sharedKeywords: keywords,
      });
    }
  }
  console.log(`\r  配对计算完成，共 ${computed.toLocaleString()} 对`);

  // 按分数降序排列
  pairs.sort((x, y) => y.score - x.score);

  // 分为高置信度和中置信度
  const highConf = pairs.filter((p) => p.score >= 15);
  const midConf = pairs.filter((p) => p.score >= 8 && p.score < 15);

  console.log(`候选关系总数：${pairs.length}`);
  console.log(`  高置信度（>=15）：${highConf.length}`);
  console.log(`  中置信度（8-14）：${midConf.length}`);

  // ── 生成 Markdown 报告 ──────────────────────────────────────────────

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const lines = [
    "## 候选关系清单",
    `生成时间: ${today}`,
    "",
    `共发现 **${pairs.length}** 条候选关系（高置信度 ${highConf.length}，中置信度 ${midConf.length}）`,
    "",
  ];

  // 每个置信度层级最多展示的行数
  const MAX_ROWS_PER_TIER = 500;

  // 高置信度表格
  lines.push("### 高置信度（分数 >= 15）", "");
  if (highConf.length > 0) {
    const shown = highConf.slice(0, MAX_ROWS_PER_TIER);
    lines.push(`> 共 ${highConf.length} 条，此处展示前 ${shown.length} 条（按分数降序）`, "");
    lines.push("| 来源单元 | 目标单元 | 建议关系 | 分数 | 共享主题 |");
    lines.push("|----------|----------|----------|------|----------|");
    for (const p of shown) {
      const themesStr = p.sharedThemes.join("、") || "-";
      lines.push(
        `| [[${p.a.basename}]] | [[${p.b.basename}]] | ${p.relationType} | ${p.score} | ${themesStr} |`
      );
    }
  } else {
    lines.push("暂无高置信度候选关系。");
  }
  lines.push("");

  // 中置信度表格
  lines.push("### 中置信度（分数 8-14）", "");
  if (midConf.length > 0) {
    const shown = midConf.slice(0, MAX_ROWS_PER_TIER);
    lines.push(`> 共 ${midConf.length} 条，此处展示前 ${shown.length} 条（按分数降序）`, "");
    lines.push("| 来源单元 | 目标单元 | 建议关系 | 分数 | 共享主题 |");
    lines.push("|----------|----------|----------|------|----------|");
    for (const p of shown) {
      const themesStr = p.sharedThemes.join("、") || "-";
      lines.push(
        `| [[${p.a.basename}]] | [[${p.b.basename}]] | ${p.relationType} | ${p.score} | ${themesStr} |`
      );
    }
  } else {
    lines.push("暂无中置信度候选关系。");
  }
  lines.push("");

  // 统计摘要
  lines.push("### 关系类型分布", "");
  const typeCounts = {};
  for (const p of pairs) {
    typeCounts[p.relationType] = (typeCounts[p.relationType] || 0) + 1;
  }
  lines.push("| 关系类型 | 数量 |");
  lines.push("|----------|------|");
  for (const [type, count] of Object.entries(typeCounts).sort(
    (a, b) => b[1] - a[1]
  )) {
    lines.push(`| ${type} | ${count} |`);
  }
  lines.push("");

  const mdContent = lines.join("\n");

  // ── 写入文件 ──────────────────────────────────────────────────────────

  fs.mkdirSync(statusRoot, { recursive: true });

  const mdPath = path.join(statusRoot, "候选关系清单.md");
  fs.writeFileSync(mdPath, mdContent, "utf8");
  console.log(`Markdown 报告已生成：${path.relative(root, mdPath)}`);

  // JSON 输出（前 50 条）
  const top50 = pairs.slice(0, 50).map((p) => ({
    source_id: p.a.id,
    source_title: p.a.title,
    source_type: p.a.prefix,
    target_id: p.b.id,
    target_title: p.b.title,
    target_type: p.b.prefix,
    relation_type: p.relationType,
    score: p.score,
    shared_themes: p.sharedThemes,
    shared_keywords: p.sharedKeywords,
  }));

  const jsonPath = path.join(statusRoot, "候选关系.json");
  fs.writeFileSync(jsonPath, JSON.stringify(top50, null, 2), "utf8");
  console.log(`JSON 数据已生成：${path.relative(root, jsonPath)}`);

  console.log("\n完成。");
}

main();
