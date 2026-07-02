# Acceptance Criteria

## 什么叫「系统能用了」

首次交付不要求全量结构化完成。

首次交付的最低标准是：

- 工程骨架已建立
- 根级 `AGENTS.md / CLAUDE.md / README.md / SOURCE_OF_TRUTH.md` 已存在
- 规则文件、模板文件、脚本文件已写入
- 原始素材已复制到 `01-原始素材区/完整副本/`
- 来源候选、原始索引、待处理清单已生成
- 首批样本已经抽成内容单元
- 已出现主题地图
- 已出现选题装配稿
- 已生成关系索引
- 已生成去重候选
- 已生成处理状态总览

## 最低数量门槛

样本模式下，默认至少看到：

- `15` 个内容单元
- `1` 张主题地图
- `2` 份以上装配稿

## 关键核验点

### 单元可复用

抽取后的内容单元不能只是标题、关键词或占位符回填。

至少要满足：

- `QST.question_text` 不能等于原文标题
- `OPI.core_claim` 不能只是关键词列表或数据标签
- `CON.concept_definition` 必须对准真实核心概念
- `CAS.case_summary / case_process / case_result` 不能同时停留在占位状态
- `SOL.action_steps` 不能继续是 `待人工补全步骤 1`

### 来源追溯

抽取后的内容单元，`source_documents` 不能继续停留在 `SRC-*` 占位符，必须写入真实来源 ID。

### 关系有效

运行 `node 07-脚本与工具/generate-link-map.js` 后，`03-处理状态/关系索引.csv` 和 `关系总览.md` 必须存在。

### 去重可审计

运行 `node 07-脚本与工具/generate-duplicate-candidates.js` 后，`03-处理状态/去重候选索引.csv` 和 `去重与冲突总览.md` 必须存在。

### Obsidian 可见

运行 `node 07-脚本与工具/fill-obsidian-links.js` 后，内容单元正文 `## 关联单元` 里应补入 `[[文件名]]`。

### 装配不是空壳

- 主题地图 `主题定义` 不能继续停留在 `待人工补全`
- 选题装配稿 `目标受众 / 装配理由 / 建议结构 / 表达骨架` 不能全部为空

## 验收命令

```bash
node 07-脚本与工具/generate-source-registry.js
node 07-脚本与工具/rebuild-processing-ledger.js
node 07-脚本与工具/extract-sample-units.js --help
node 07-脚本与工具/generate-link-map.js
node 07-脚本与工具/generate-duplicate-candidates.js
node 07-脚本与工具/fill-obsidian-links.js
node 07-脚本与工具/summarize-system.js
node 07-脚本与工具/assemble-topic-from-units.js --title '示例选题' --auto --top 3
```
