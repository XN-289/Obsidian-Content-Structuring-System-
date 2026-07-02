# 内容结构化系统

这是一个把原始内容资产加工为「内容单元」的新工程。

## 先看哪里

1. `SOURCE_OF_TRUTH.md`
2. `AGENTS.md`
3. `03-处理状态/处理状态总览.md`

## 当前默认目标

- 新工程目录已建立
- 规则文件、模板文件、状态文件已建立
- 原始素材副本已复制到 `01-原始素材区/完整副本/`
- 已建立来源注册、原始索引、待处理清单
- 已完成首批样本文稿的内容单元抽取
- 已建立关系索引与关系总览
- 已建立去重候选索引与去重总览
- 已建立主题地图和选题装配层
- 已建立系统总览脚本

## 处理入口

- 批量生成来源候选：`node 07-脚本与工具/generate-source-registry.js`
- 重建原始索引与待处理清单：`node 07-脚本与工具/rebuild-processing-ledger.js`
- 自动抽取首批样本：`node 07-脚本与工具/extract-sample-units.js --help`
- 基于真实单元重组新选题：`node 07-脚本与工具/assemble-topic-from-units.js --title '你的选题' ...`
- 按选题自动推荐第一版装配：`node 07-脚本与工具/assemble-topic-from-units.js --title '选题' --auto --top 3`
- 生成关系索引：`node 07-脚本与工具/generate-link-map.js`
- 生成去重候选：`node 07-脚本与工具/generate-duplicate-candidates.js`
- 补全 `Obsidian` 链接：`node 07-脚本与工具/fill-obsidian-links.js`
- 输出系统总览：`node 07-脚本与工具/summarize-system.js`
