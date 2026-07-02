#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const root = path.resolve(process.cwd());
const unitRoot = path.join(root, "02-内容单元库");
const sourceRoot = path.join(root, "01-原始素材区");
const stateRoot = path.join(root, "03-处理状态");
const logPath = path.join(stateRoot, "脉络标注日志.md");

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

// 解析命令行参数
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

// 读取文件
function readTextSafe(file) {
  const ext = path.extname(file).toLowerCase();
  if (![".md", ".txt", ".html", ".json", ".csv", ".jsonl"].includes(ext)) return "";
  return fs.readFileSync(file, "utf8");
}

// 提取 frontmatter
function extractFrontmatter(content) {
  // 支持多种换行符格式
  const normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?/);
  return match ? match[1] : "";
}

// 获取标量字段
function getScalar(frontmatter, field) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = frontmatter.match(new RegExp(`^${escaped}:\\s*(.+)$`, "m"));
  return match ? match[1].trim() : "";
}

// 获取列表字段
function getList(frontmatter, field) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = frontmatter.match(new RegExp(`^${escaped}:\\n((?:\\s+-\\s+.+\\n?)*)`, "m"));
  if (!match) return [];
  return match[1]
    .split("\n")
    .map((line) => line.trim().replace(/^- /, "").trim())
    .filter(Boolean);
}

// 更新 frontmatter 字段
function updateFrontmatterField(content, field, value) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // 如果字段已存在，更新它
  if (content.match(new RegExp(`^${escaped}:`, "m"))) {
    return content.replace(
      new RegExp(`^${escaped}:.*$`, "m"),
      `${field}: ${value}`
    );
  }

  // 如果字段不存在，在 relationships 之前插入
  const lines = content.split("\n");
  const relIndex = lines.findIndex((line) => line.trim().startsWith("relationships:"));
  if (relIndex !== -1) {
    lines.splice(relIndex, 0, `${field}: ${value}`);
    return lines.join("\n");
  }

  // 如果没有 relationships，在 frontmatter 末尾插入
  const fmEnd = content.indexOf("---", 4);
  if (fmEnd !== -1) {
    return content.slice(0, fmEnd) + `${field}: ${value}\n` + content.slice(fmEnd);
  }

  return content;
}

// 更新列表字段
function updateFrontmatterList(content, field, values) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const listContent = values.map((v) => `  - ${v}`).join("\n");

  // 如果字段已存在，更新它
  if (content.match(new RegExp(`^${escaped}:`, "m"))) {
    return content.replace(
      new RegExp(`^${escaped}:\\n(?:\\s+-\\s+.+\\n?)*`, "m"),
      `${field}:\n${listContent}\n`
    );
  }

  // 如果字段不存在，在 relationships 之前插入
  const lines = content.split("\n");
  const relIndex = lines.findIndex((line) => line.trim().startsWith("relationships:"));
  if (relIndex !== -1) {
    lines.splice(relIndex, 0, `${field}:\n${listContent}`);
    return lines.join("\n");
  }

  return content;
}

// 分析原文，推断脉络字段
function analyzeSourceArticle(sourceText, unitType) {
  const text = sourceText.toLowerCase();
  const paragraphs = sourceText.split(/\n{2,}/).filter((p) => p.trim().length > 20);

  // 推断叙事位置
  let narrativePosition = "概念展开"; // 默认
  if (unitType === "问题单元") {
    narrativePosition = "痛点引入";
  } else if (unitType === "观点单元") {
    narrativePosition = "冲突建立";
  } else if (unitType === "案例单元") {
    narrativePosition = "案例支撑";
  } else if (unitType === "方案单元") {
    narrativePosition = "方案收束";
  }

  // 检查是否在文章开头（痛点引入）
  const firstParagraphs = paragraphs.slice(0, 3).join(" ");
  if (/你是否|你有没有|很多人都|为什么|如何|怎么/.test(firstParagraphs)) {
    if (unitType === "问题单元") {
      narrativePosition = "痛点引入";
    }
  }

  // 检查是否有冲突性表述
  if (/但是|然而|不过|其实|真相是|不是|而是/.test(sourceText)) {
    if (unitType === "观点单元") {
      narrativePosition = "冲突建立";
    }
  }

  // 推断情绪基调
  let emotionalTone = "冷静"; // 默认
  if (/痛苦|难受|焦虑|迷茫|困惑|挣扎/.test(text)) {
    emotionalTone = "共情";
  }
  if (/必须|一定要|不能|不要|错误|失败/.test(text)) {
    emotionalTone = "刺痛";
  }
  if (/想知道|好奇|探索|发现|原来/.test(text)) {
    emotionalTone = "好奇";
  }
  if (/终于|解脱|释怀|放下|接受/.test(text)) {
    emotionalTone = "释然";
  }
  if (/赶紧|马上|立刻|现在|时间不多/.test(text)) {
    emotionalTone = "紧迫";
  }
  if (/温暖|陪伴|支持|理解|安慰/.test(text)) {
    emotionalTone = "温暖";
  }
  if (/有趣|好玩|哈哈|笑|幽默/.test(text)) {
    emotionalTone = "幽默";
  }

  // 推断核心意图
  let articleIntent = "启发"; // 默认
  if (/我认为|我觉得|一定是|肯定是|必须/.test(text)) {
    articleIntent = "说服";
  }
  if (/你是否|你有没有|很多人|其实/.test(text)) {
    articleIntent = "唤醒";
  }
  if (/陪伴|一起|我们|共同/.test(text)) {
    articleIntent = "陪伴";
  }
  if (/挑战|质疑|反思|重新思考/.test(text)) {
    articleIntent = "挑衅";
  }
  if (/解答|解释|为什么|原因/.test(text)) {
    articleIntent = "解惑";
  }
  if (/真相|本质|揭示|揭露/.test(text)) {
    articleIntent = "揭示";
  }
  if (/安慰|抚慰|放心|没关系/.test(text)) {
    articleIntent = "抚慰";
  }

  return {
    narrative_position: narrativePosition,
    emotional_tone: emotionalTone,
    article_intent: articleIntent,
  };
}

// 处理单个单元
function processUnit(unitFile, dryRun = false) {
  const content = readTextSafe(unitFile);
  const frontmatter = extractFrontmatter(content);

  const id = getScalar(frontmatter, "id");
  const type = getScalar(frontmatter, "type");
  const title = getScalar(frontmatter, "title");
  const sourceDocuments = getList(frontmatter, "source_documents");
  const narrativePosition = getScalar(frontmatter, "narrative_position");
  const emotionalTone = getScalar(frontmatter, "emotional_tone");
  const articleIntent = getScalar(frontmatter, "article_intent");
  const sourceArticleTitle = getScalar(frontmatter, "source_article_title");

  // 检查是否已标注
  if (narrativePosition && emotionalTone && articleIntent && sourceArticleTitle) {
    return { status: "已标注", id, title };
  }

  // 读取来源文章
  let sourceText = "";
  let sourceTitle = "";

  // 首先尝试从 source_documents 字段读取
  if (sourceDocuments.length > 0 && sourceDocuments[0] !== "SRC-*") {
    const sourceRel = sourceDocuments[0];
    const sourcePath = path.join(sourceRoot, sourceRel);
    if (fs.existsSync(sourcePath)) {
      sourceText = readTextSafe(sourcePath);
      sourceTitle = path.basename(sourceRel, path.extname(sourceRel));
    }
  }

  // 如果 source_documents 没有找到，尝试从 "## 来源依据" 部分读取
  if (!sourceText) {
    const sourceMatch = content.match(/## 来源依据\n\n- 来源文件：(.+)\n/);
    if (sourceMatch) {
      const sourceRel = sourceMatch[1].trim();
      const sourcePath = path.join(sourceRoot, sourceRel);
      if (fs.existsSync(sourcePath)) {
        sourceText = readTextSafe(sourcePath);
        sourceTitle = path.basename(sourceRel, path.extname(sourceRel));
      }
    }
  }

  if (!sourceText) {
    return { status: "无来源", id, title };
  }

  // 分析原文，推断脉络字段
  const inferred = analyzeSourceArticle(sourceText, type);

  // 更新内容
  let updatedContent = content;
  updatedContent = updateFrontmatterField(updatedContent, "narrative_position", inferred.narrative_position);
  updatedContent = updateFrontmatterField(updatedContent, "emotional_tone", inferred.emotional_tone);
  updatedContent = updateFrontmatterField(updatedContent, "article_intent", inferred.article_intent);
  updatedContent = updateFrontmatterField(updatedContent, "source_article_title", sourceTitle);

  if (!dryRun) {
    fs.writeFileSync(unitFile, updatedContent);
  }

  return {
    status: "已标注",
    id,
    title,
    changes: {
      narrative_position: inferred.narrative_position,
      emotional_tone: inferred.emotional_tone,
      article_intent: inferred.article_intent,
      source_article_title: sourceTitle,
    },
  };
}

// 主函数
function main() {
  const args = parseArgs(process.argv.slice(2));
  const dryRun = args["dry-run"] === true;
  const batchSize = parseInt(args.batch || "20", 10);
  const startFrom = parseInt(args.start || "0", 10);

  console.log("开始标注脉络字段...");
  console.log(`模式：${dryRun ? "试运行（不写入文件）" : "正式标注"}`);
  console.log(`批次大小：${batchSize}`);
  console.log(`起始位置：${startFrom}`);

  // 读取高价值单元队列
  const queuePath = path.join(stateRoot, "高价值单元队列.csv");
  if (!fs.existsSync(queuePath)) {
    console.error("请先运行 identify-high-value-units.js 生成处理队列");
    process.exit(1);
  }

  const queueContent = readTextSafe(queuePath);
  const queueLines = queueContent.split("\n").filter(Boolean);
  const queue = queueLines.slice(1).map((line) => {
    const cells = line.split(",").map((cell) => cell.replace(/^"|"$/g, "").replace(/""/g, '"'));
    return {
      id: cells[0],
      type: cells[1],
      title: cells[2],
      score: parseInt(cells[3], 10),
      hasNarrative: cells[7] === "是",
      file: cells[8],
    };
  });

  // 过滤出未标注的单元
  const unannotated = queue.filter((item) => !item.hasNarrative);
  console.log(`未标注单元总数：${unannotated.length}`);

  // 取出本批次
  const batch = unannotated.slice(startFrom, startFrom + batchSize);
  console.log(`本批次处理：${batch.length} 个单元`);

  // 处理每个单元
  const results = [];
  const logLines = [`## ${today} 脉络标注`, ""];

  for (const item of batch) {
    const unitPath = path.join(root, item.file);
    if (!fs.existsSync(unitPath)) {
      console.log(`跳过：${item.id} - 文件不存在`);
      continue;
    }

    const result = processUnit(unitPath, dryRun);
    results.push(result);

    logLines.push(`- ${result.id}：${result.title}`);
    if (result.changes) {
      logLines.push(`  - 叙事位置：${result.changes.narrative_position}`);
      logLines.push(`  - 情绪基调：${result.changes.emotional_tone}`);
      logLines.push(`  - 核心意图：${result.changes.article_intent}`);
      logLines.push(`  - 来源文章：${result.changes.source_article_title}`);
    } else {
      logLines.push(`  - 状态：${result.status}`);
    }
  }

  // 写入日志
  const existingLog = fs.existsSync(logPath) ? readTextSafe(logPath).trimEnd() : "# 脉络标注日志";
  fs.writeFileSync(logPath, `${existingLog}\n\n${logLines.join("\n")}\n`);

  // 输出统计
  const annotated = results.filter((r) => r.status === "已标注" && r.changes);
  const skipped = results.filter((r) => r.status === "已标注" && !r.changes);
  const noSource = results.filter((r) => r.status === "无来源");

  console.log(`\n处理完成：`);
  console.log(`- 新标注：${annotated.length}`);
  console.log(`- 已标注（跳过）：${skipped.length}`);
  console.log(`- 无来源：${noSource.length}`);

  if (annotated.length > 0) {
    console.log(`\n标注详情：`);
    for (const result of annotated) {
      console.log(`- ${result.id}：${result.title}`);
      console.log(`  叙事位置：${result.changes.narrative_position}`);
      console.log(`  情绪基调：${result.changes.emotional_tone}`);
      console.log(`  核心意图：${result.changes.article_intent}`);
    }
  }
}

main();
