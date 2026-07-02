#!/usr/bin/env node

/**
 * 深度抽取脚本：回溯原文精读，补全内容单元的核心字段
 *
 * 用法：
 *   node deep-extract.js --id OPI-20260603-001          # 处理单个单元
 *   node deep-extract.js --batch 10                      # 处理队列中前 10 个
 *   node deep-extract.js --batch 10 --start 0            # 从队列第 0 个开始
 *   node deep-extract.js --batch 10 --dry-run            # 试运行
 *
 * 流程：
 *   1. 读取单元文件，获取 source_documents
 *   2. 读取原文，提取正文（去 frontmatter）
 *   3. 将原文和单元信息输出为结构化 JSON，供 AI 处理
 *   4. AI 处理后写回单元文件
 */

const fs = require("fs");
const path = require("path");

const root = path.resolve(process.cwd());
const unitRoot = path.join(root, "02-内容单元库");
const sourceRoot = path.join(root, "01-原始素材区");
const stateRoot = path.join(root, "03-处理状态");
const outputDir = path.join(stateRoot, "深度抽取任务");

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
    else { result[key] = next; i += 1; }
  }
  return result;
}

function readText(file) {
  return fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

function getFM(content, field) {
  const match = content.match(new RegExp(`^${field}:\\s*(.+)$`, "m"));
  return match ? match[1].trim() : "";
}

function getListFM(content, field) {
  const match = content.match(new RegExp(`^${field}:\\n((?:\\s+-\\s+.+\\n?)*)`, "m"));
  if (!match) return [];
  return match[1].split("\n").map(l => l.trim().replace(/^- /, "").trim()).filter(Boolean);
}

function getBody(content) {
  const match = content.match(/^---\n[\s\S]*?\n---\n?([\s\S]*)$/);
  return match ? match[1].trim() : "";
}

function stripFrontmatter(text) {
  return text.replace(/^---\n[\s\S]*?\n---\n?/, "").trim();
}

// 从 source_documents 或 来源依据 中找到原文路径
function findSourcePath(unitContent) {
  const sources = getListFM(unitContent, "source_documents");
  for (const src of sources) {
    if (src === "SRC-*") continue;
    const fullPath = path.join(sourceRoot, src);
    if (fs.existsSync(fullPath)) return { path: fullPath, rel: src };
  }
  // fallback: 从"来源依据"段落提取
  const bodyMatch = unitContent.match(/来源文件：(.+)/);
  if (bodyMatch) {
    const rel = bodyMatch[1].trim();
    const fullPath = path.join(sourceRoot, rel);
    if (fs.existsSync(fullPath)) return { path: fullPath, rel };
  }
  return null;
}

// 加载高价值单元队列
function loadQueue() {
  const csvPath = path.join(stateRoot, "高价值单元队列.csv");
  if (!fs.existsSync(csvPath)) return null;
  const lines = readText(csvPath).split("\n").filter(Boolean);
  return lines.slice(1).map(line => {
    const cells = line.split(",").map(c => c.replace(/^"|"$/g, "").replace(/""/g, '"'));
    return {
      id: cells[0],
      type: cells[1],
      title: cells[2],
      score: parseInt(cells[3], 10),
      hasNarrative: cells[7] === "是",
      relPath: cells[8],
    };
  }).filter(item => item.id && item.relPath);
}

// 找到单元文件路径
function findUnitFile(id) {
  for (const [prefix, dir] of Object.entries(typeDirs)) {
    const unitDir = path.join(unitRoot, dir);
    if (!fs.existsSync(unitDir)) continue;
    const files = fs.readdirSync(unitDir).filter(f => f.startsWith(id + "_") && f.endsWith(".md"));
    if (files.length > 0) return path.join(unitDir, files[0]);
  }
  return null;
}

// 为单个单元生成深度抽取任务
function generateExtractionTask(unitFile) {
  const unitContent = readText(unitFile);
  const id = getFM(unitContent, "id");
  const type = getFM(unitContent, "type");
  const title = getFM(unitContent, "title");
  const questionText = getFM(unitContent, "question_text");
  const conceptDef = getFM(unitContent, "concept_definition");
  const coreClaim = getFM(unitContent, "core_claim");
  const caseSummary = getFM(unitContent, "case_summary");
  const solutionSummary = getFM(unitContent, "solution_summary");
  const themes = getListFM(unitContent, "themes");
  const keywords = getListFM(unitContent, "keywords");
  const narrativePos = getFM(unitContent, "narrative_position");
  const emotionalTone = getFM(unitContent, "emotional_tone");
  const articleIntent = getFM(unitContent, "article_intent");
  const sourceArticleTitle = getFM(unitContent, "source_article_title");

  const source = findSourcePath(unitContent);
  let sourceText = "";
  if (source) {
    sourceText = stripFrontmatter(readText(source.path));
    // 限制原文长度，避免太长
    if (sourceText.length > 8000) {
      sourceText = sourceText.slice(0, 8000) + "\n\n[...原文截断，共 " + sourceText.length + " 字]";
    }
  }

  const currentFields = {
    question_text: questionText,
    concept_definition: conceptDef,
    core_claim: coreClaim,
    case_summary: caseSummary,
    solution_summary: solutionSummary,
  };

  // 检查哪些字段需要补全
  const needsWork = {};
  for (const [key, val] of Object.entries(currentFields)) {
    if (!val || val.includes("待人工补全") || val.includes("待补") || val.includes("对应的核心判断待人工补全") || val.includes("出现了需要稳定定义的概念")) {
      needsWork[key] = true;
    }
  }

  return {
    id,
    type,
    title,
    themes,
    keywords,
    narrativePos,
    emotionalTone,
    articleIntent,
    sourceArticleTitle,
    sourceRel: source ? source.rel : "无来源",
    sourceText,
    currentFields,
    needsWork,
    unitFile: path.relative(root, unitFile).replaceAll(path.sep, "/"),
  };
}

// 生成 AI 处理提示
function generatePrompt(task) {
  const typeInstructions = {
    "问题单元": {
      field: "question_text",
      instruction: "用一句精准的问句概括这篇文章试图回答的核心问题。不要用陈述句，必须是问句。保留原文的语气和立场。",
    },
    "概念单元": {
      field: "concept_definition",
      instruction: "用一段话（2-3句）精确定义这篇文章中出现的核心概念。必须解释清楚这个概念是什么、不是什么、为什么重要。",
    },
    "观点单元": {
      field: "core_claim",
      instruction: "用一段话（2-3句）准确复述这篇文章的核心判断/主张。必须保留作者的立场和语气，不要neutral化。如果是批判性的，保留批判性；如果是反思性的，保留反思性。",
    },
    "案例单元": {
      field: "case_summary",
      instruction: "用一段话概括这篇文章中最有说服力的案例。包括：谁、做了什么、结果如何、这个案例证明了什么。",
    },
    "方案单元": {
      field: "solution_summary",
      instruction: "用一段话概括这篇文章给出的核心方案或行动建议。保留具体的步骤和逻辑。",
    },
  };

  const typeInfo = typeInstructions[task.type] || typeInstructions["观点单元"];

  return `你是一个内容分析专家。请根据原文，精确补全以下内容单元的核心字段。

## 单元信息
- ID: ${task.id}
- 类型: ${task.type}
- 标题: ${task.title}
- 主题: ${task.themes.join("、")}
- 关键词: ${task.keywords.join("、")}
- 叙事位置: ${task.narrativePos || "未标注"}
- 情绪基调: ${task.emotionalTone || "未标注"}
- 核心意图: ${task.articleIntent || "未标注"}

## 原文内容
${task.sourceText || "（无原文）"}

## 任务
${typeInfo.instruction}

## 输出格式
请只输出补全后的字段值，不要输出其他内容。直接输出文字，不要加引号或标记。`;
}

// 主函数
const args = parseArgs(process.argv.slice(2));
fs.mkdirSync(outputDir, { recursive: true });

if (args.id) {
  // 处理单个单元
  const unitFile = findUnitFile(args.id);
  if (!unitFile) { console.error(`找不到单元：${args.id}`); process.exit(1); }
  const task = generateExtractionTask(unitFile);
  console.log(JSON.stringify(task, null, 2));
  process.exit(0);
}

if (args.batch) {
  const batchSize = parseInt(args.batch, 10);
  const startFrom = parseInt(args.start || "0", 10);
  const dryRun = args["dry-run"] === true;

  const queue = loadQueue();
  if (!queue) { console.error("找不到高价值单元队列，请先运行 identify-high-value-units.js"); process.exit(1); }

  // 过滤出需要补全的单元（content fields 有 "待人工补全" 等占位符的）
  const needWork = [];
  for (const item of queue) {
    const unitFile = findUnitFile(item.id);
    if (!unitFile) continue;
    const task = generateExtractionTask(unitFile);
    if (Object.keys(task.needsWork).length > 0) {
      needWork.push(task);
    }
  }

  console.log(`需要深度抽取的单元数：${needWork.length}`);
  const batch = needWork.slice(startFrom, startFrom + batchSize);
  console.log(`本批次处理：${batch.length} 个单元`);

  const tasks = [];
  for (const task of batch) {
    const prompt = generatePrompt(task);
    const outFile = path.join(outputDir, `${task.id}.json`);
    const taskData = {
      id: task.id,
      type: task.type,
      title: task.title,
      unitFile: task.unitFile,
      sourceRel: task.sourceRel,
      needsWork: task.needsWork,
      prompt,
    };

    if (!dryRun) {
      fs.writeFileSync(outFile, JSON.stringify(taskData, null, 2));
    }
    tasks.push(taskData);

    console.log(`\n- ${task.id}：${task.title}`);
    console.log(`  来源：${task.sourceRel}`);
    console.log(`  需补全：${Object.keys(task.needsWork).join("、")}`);
  }

  console.log(`\n任务文件已生成到：${outputDir}`);
  console.log(`共 ${tasks.length} 个任务`);
} else {
  console.log("用法：");
  console.log("  node deep-extract.js --id OPI-20260603-001");
  console.log("  node deep-extract.js --batch 10");
  console.log("  node deep-extract.js --batch 10 --start 0");
  console.log("  node deep-extract.js --batch 10 --dry-run");
}
