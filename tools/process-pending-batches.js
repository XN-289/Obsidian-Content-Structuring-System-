#!/usr/bin/env node

/**
 * 自动批量处理待处理清单中的文稿
 * 用法: node 07-脚本与工具/process-pending-batches.js [每批数量] [起始行]
 * 默认每批 10 篇，从第 2 行开始（跳过 CSV 头）
 */

const fs = require("fs");
const path = require("path");

// Import functions from extract-sample-units.js by requiring its internals
// Since the script is not modular, we'll use child_process to call it

const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const stateRoot = path.join(root, "03-处理状态");
const pendingPath = path.join(stateRoot, "待处理清单.csv");
const processedPath = path.join(stateRoot, "已处理清单.csv");

const batchSize = parseInt(process.argv[2] || "10", 10);
const startLine = parseInt(process.argv[3] || "2", 10);

function parseCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "\"") {
      if (inQuotes && line[i + 1] === "\"") {
        current += "\"";
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current);
      current = "";
    } else current += ch;
  }
  cells.push(current);
  return cells;
}

function loadProcessedSet() {
  if (!fs.existsSync(processedPath)) return new Set();
  const lines = fs.readFileSync(processedPath, "utf8").split("\n").filter(Boolean);
  const set = new Set();
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    if (cells[0]) set.add(cells[0]);
  }
  return set;
}

function loadPendingPaths() {
  const lines = fs.readFileSync(pendingPath, "utf8").split("\n").filter(Boolean);
  const paths = [];
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    if (cells[0] && cells[1] === "待处理") {
      paths.push(cells[0].replace(/^"|"$/g, ""));
    }
  }
  return paths;
}

const processedSet = loadProcessedSet();
const allPending = loadPendingPaths().filter(p => !processedSet.has(p));

console.log(`已处理: ${processedSet.size} 篇`);
console.log(`待处理: ${allPending.length} 篇`);
console.log(`本批处理: 从第 ${startLine - 1} 个待处理项开始，每批 ${batchSize} 篇`);

const batch = allPending.slice(startLine - 2, startLine - 2 + batchSize);

if (batch.length === 0) {
  console.log("没有更多待处理文稿。");
  process.exit(0);
}

console.log(`\n开始处理 ${batch.length} 篇文稿...`);
for (const p of batch) {
  console.log(`  - ${p}`);
}

// Call extract-sample-units.js with the batch
const filesArg = batch.join(",");

try {
  const result = execFileSync("node", ["07-脚本与工具/extract-sample-units.js", "--files", filesArg], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
  });

  const output = JSON.parse(result);
  console.log(`\n处理完成:`);
  console.log(`  处理文稿: ${output.processedFiles.length} 篇`);
  console.log(`  跳过文稿: ${output.skippedFiles.length} 篇`);
  console.log(`  新增单元: ${output.count} 个`);
} catch (err) {
  console.error("处理失败:", err.stdout || err.message);
  process.exit(1);
}
