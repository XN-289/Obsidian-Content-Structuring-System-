# Obsidian Content Structuring System

[中文](#简介) | [English](#english)

---

## 简介

**把本地大量文稿、推文、选题、案例变成可复用、可追溯、可重组的内容结构化工程。**

这不是一个笔记整理工具。它是一套完整的内容资产工程化系统，基于 Obsidian 构建，配合 Node.js 脚本和 AI Agent 工作流，把你的存量内容从「堆在文件夹里的库存」变成「能持续生长、能跨主题重组的内容单元网络」。

### 核心能力

- **内容单元抽取**：从原始文稿中自动抽取问题、概念、观点、案例、方案五类结构化单元
- **主题地图**：按主题聚合内容单元，形成可浏览的知识网络
- **选题装配**：从现有单元跨主题重组出新的选题骨架和表达结构
- **关系与去重**：自动识别单元间关系（回应/解释/证明/冲突）和重复内容
- **脉络标注**：为每个单元标注叙事位置、情绪基调、核心意图等"基因信息"
- **Obsidian 原生**：所有内容单元都是独立 Markdown 文件，支持双链、图谱、标签

### 适合谁

- 本地已经积累 50+ 篇文稿的内容创作者
- 想把旧内容变成可复用资产的公众号/博客作者
- 需要在 Obsidian 里构建内容知识网络的用户
- 想让 AI Agent 围绕已有素材持续生成新内容的团队

### 不适合谁

- 只有零散素材，想做轻量整理
- 只想优化单篇内容
- 没有明确内容边界就想全量处理

---

## English

**Turn your local content archive into a reusable, traceable, recombinable structured content project.**

This is not a note-taking tool. It's a complete content asset engineering system built on Obsidian, powered by Node.js scripts and AI Agent workflows. It transforms your content from "files sitting in folders" into "content unit networks that can grow and cross-pollinate."

### Core Capabilities

- **Content Unit Extraction**: Automatically extract 5 types of structured units from raw articles — Questions, Concepts, Opinions, Cases, Solutions
- **Topic Maps**: Aggregate content units by topic into browsable knowledge networks
- **Topic Assembly**: Cross-pollinate existing units into new topic skeletons and expression structures
- **Relationships & Deduplication**: Auto-detect unit relationships (respond/explain/prove/conflict) and duplicate content
- **Narrative Annotation**: Tag each unit with narrative position, emotional tone, article intent — the "genetic code" of content
- **Obsidian Native**: All content units are standalone Markdown files with wikilinks, graph view, and tag support

### Who It's For

- Content creators with 50+ articles in local storage
- Blog/newsletter authors who want to turn old content into reusable assets
- Users building content knowledge networks in Obsidian
- Teams wanting AI Agents to generate new content from existing material

---

## 快速开始

### 安装

#### Claude Code

```bash
claude skill add XN-289/obsidian-content-system
```

#### 手动安装

```bash
git clone git@github.com:XN-289/Obsidian-based-content-structuring-system.git
```

### 最短启动链路

```bash
# 1. 初始化新工程
node tools/init-content-system.js /你的/新工程目录

# 2. 复制 3-5 篇代表性文稿到 01-原始素材区/完整副本/

# 3. 生成来源候选与原始索引
cd /你的/新工程目录
node 07-脚本与工具/generate-source-registry.js
node 07-脚本与工具/rebuild-processing-ledger.js

# 4. 自动抽取首批样本
node 07-脚本与工具/extract-sample-units.js --files '完整副本/文件1.md,完整副本/文件2.md'

# 5. 跑校验链路
node 07-脚本与工具/generate-link-map.js
node 07-脚本与工具/generate-duplicate-candidates.js
node 07-脚本与工具/fill-obsidian-links.js
node 07-脚本与工具/summarize-system.js

# 6. 用真实单元重组新选题
node 07-脚本与工具/assemble-topic-from-units.js --title '你的选题' --auto --top 3
```

详见 [docs/quickstart.md](docs/quickstart.md)。

---

## 系统结构

```
{工程根}/
├── AGENTS.md                 # 跨宿主规则、目录职责
├── CLAUDE.md                 # Claude Code 说明
├── SOURCE_OF_TRUTH.md        # 数据权威索引
├── README.md
├── 00-规则与索引/             # 系统规则、字段规范、关系规则
├── 01-原始素材区/             # 原始文稿副本（不可改写）
├── 02-内容单元库/             # 5 类结构化内容单元
│   ├── 问题单元/
│   ├── 概念单元/
│   ├── 观点单元/
│   ├── 案例单元/
│   └── 方案单元/
├── 03-处理状态/               # 进度、索引、日志
├── 04-模板/                   # 7 份模板文件
├── 05-主题地图/               # 主题层组织
├── 06-选题装配/               # 面向发布的重组稿
└── 07-脚本与工具/             # 18 个 Node.js 脚本
```

---

## 内容单元

系统把内容拆成 5 类最小语义对象：

| 类型 | 前缀 | 核心字段 | 用途 |
|------|------|----------|------|
| 问题单元 | `QST` | `question_text`, `question_type` | 捕捉读者面临的核心问题 |
| 概念单元 | `CON` | `concept_definition`, `concept_function` | 提炼关键概念定义 |
| 观点单元 | `OPI` | `core_claim`, `claim_scope` | 提取核心判断和立场 |
| 案例单元 | `CAS` | `case_summary`, `case_process`, `case_result` | 记录具体事件和数据 |
| 方案单元 | `SOL` | `action_steps`, `expected_result` | 沉淀可执行的方法路径 |

每个单元还携带脉络字段（`narrative_position`, `emotional_tone`, `article_intent`, `source_article_title`），记录它在原文中的叙事位置和情绪基调。

### 关系类型

- `回应`：一个单元直接回应另一个
- `解释`：概念解释问题/观点/方案
- `证明`：案例证明观点/方案/问题判断
- `冲突`：两个单元在判断方向上直接冲突

### 去重类型

- `完全重复` / `同义重复`：默认合并
- `近似重复` / `重复讲述`：保留独立单元

---

## 工作流程

系统按 4 个模式逐档升级，每档有明确的升档闸门：

```
审计模式 → 样本模式 → 批量模式 → 全量模式
```

1. **审计模式**：统计素材规模，判断是否满足门槛（50+ 文件或 80000+ 字）
2. **样本模式**：处理 3-5 篇样本，验证结构可行性，产出 15+ 内容单元
3. **批量模式**：按批次推进，每批复盘，确认规则稳定
4. **全量模式**：对剩余库存持续扩展

默认交付目标是「系统能用了」，不追求首次全量完成。

---

## 工具脚本

| 脚本 | 用途 |
|------|------|
| `init-content-system.js` | 初始化工程骨架 |
| `generate-source-registry.js` | 批量生成来源注册候选 |
| `rebuild-processing-ledger.js` | 重建原始素材索引与待处理清单 |
| `extract-sample-units.js` | 从样本文稿抽取内容单元草稿 |
| `generate-unit-draft.js` | 生成内容单元草稿 |
| `deep-extract.js` | 深度抽取脉络字段 |
| `annotate-narrative-fields.js` | 批量标注脉络字段 |
| `identify-high-value-units.js` | 识别高价值内容单元 |
| `generate-link-map.js` | 生成关系索引与关系总览 |
| `generate-duplicate-candidates.js` | 生成去重候选与冲突审计 |
| `fill-obsidian-links.js` | 补全 Obsidian `[[双链]]` |
| `assemble-topic-from-units.js` | 从单元装配主题地图与选题 |
| `smart-assemble.js` | 智能选题装配 |
| `run-batch.js` | 批量处理原始素材 |
| `run-batch-direct.js` | 直接批量处理 |
| `run-batch-from-file.js` | 从文件列表批量处理 |
| `process-pending-batches.js` | 处理待处理批次 |
| `summarize-system.js` | 输出系统状态总览 |

所有脚本通过 `node` 运行，详见 [docs/quickstart.md](docs/quickstart.md)。

---

## 项目文件

| 文件 | 用途 |
|------|------|
| `SKILL.md` | Claude Code / Codex skill 定义 |
| `AGENTS.md` | 跨宿主规则（复制到工程根） |
| `CLAUDE.md` | Claude Code 说明（复制到工程根） |
| `SOURCE_OF_TRUTH.md` | 数据权威索引（复制到工程根） |
| `scaffold/root/` | 初始化时复制到工程根的文件 |
| `scaffold/rules/` | 初始化时复制到 `00-规则与索引/` 的规则 |
| `templates/` | 7 份内容单元和选题模板 |
| `tools/` | 18 个 Node.js 处理脚本 |
| `docs/` | 快速启动和验收标准 |

---

## 适用场景

- **公众号内容复用**：把 200 篇旧文章拆成内容单元，跨主题重组出新选题
- **知识库构建**：把课程稿、案例、研究素材结构化为可检索的知识网络
- **AI Agent 内容生产**：让 AI 基于结构化单元持续生成新内容，而不是每次都重读原文
- **选题发现**：通过关系网络和主题地图，发现隐藏的内容关联和选题盲区

---

## 许可

MIT
