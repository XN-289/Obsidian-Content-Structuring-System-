#!/usr/bin/env node

/**
 * 批量处理包装脚本：从文本文件读取文件列表，直接调用 extract-sample-units.js
 * 用法: node 07-脚本与工具/run-batch-direct.js <文件列表路径>
 * 文件列表每行一个相对路径，如 "完整副本/xxx.md"
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const batchFile = process.argv[2];
if (!batchFile) {
  console.error("用法: node 07-脚本与工具/run-batch-direct.js <文件列表路径>");
  process.exit(1);
}

const root = path.resolve(__dirname, "..");
const fullPath = path.resolve(root, batchFile);
const rawLines = fs.readFileSync(fullPath, "utf8").trim().split("\n").filter(Boolean);
const lines = rawLines.map(l => {
  const trimmed = l.trim();
  return trimmed.startsWith("完整副本/") ? trimmed : `完整副本/${trimmed}`;
});

console.log(`准备处理 ${lines.length} 个文件...`);

// Pass files as a single --files argument, the script splits on commas
const filesArg = lines.join(",");

const result = execFileSync("node", ["07-脚本与工具/extract-sample-units.js", "--files", filesArg], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 20 * 1024 * 1024,
});
console.log(result);
