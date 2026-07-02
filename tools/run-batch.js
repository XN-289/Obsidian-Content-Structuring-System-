#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const batchFile = process.argv[2];
if (!batchFile) {
  console.error("用法: node run-batch.js <批次文件路径>");
  process.exit(1);
}

const lines = fs.readFileSync(batchFile, "utf8").trim().split("\n").filter(Boolean);
const filesArg = lines.join(",");

try {
  const result = execSync(`node 07-脚本与工具/extract-sample-units.js --files "${filesArg}"`, {
    cwd: path.resolve(__dirname, ".."),
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  console.log(result);
} catch (err) {
  console.error(err.stdout || err.message);
  process.exit(1);
}
