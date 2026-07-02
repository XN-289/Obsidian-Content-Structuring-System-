#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const batchFile = process.argv[2];
if (!batchFile) {
  console.error("用法: node run-batch-from-file.js <批次文件路径>");
  process.exit(1);
}

const root = path.resolve(__dirname, "..");
const fullPath = path.resolve(root, batchFile);
const lines = fs.readFileSync(fullPath, "utf8").trim().split("\n").filter(Boolean);

// Add prefix "完整副本/" to each filename
const files = lines.map(line => `完整副本/${line.trim()}`);
const filesArg = files.join(",");

console.log(`准备处理 ${files.length} 个文件...`);

try {
  const result = execSync(`node 07-脚本与工具/extract-sample-units.js --files "${filesArg}"`, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  console.log(result);
} catch (err) {
  console.error(err.stdout || err.message);
  process.exit(1);
}
