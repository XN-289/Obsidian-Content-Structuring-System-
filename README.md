<div align="center">

# 🧬 Obsidian Content Structuring System

**把散落的文稿变成可碰撞、可生长的内容单元网络。**

不只是整理——是用已有内容生成你从未想过的新想法。

[English](#english) · [快速开始](#快速开始) · [创意引擎](#创意引擎) · [安装](#安装)

</div>

---

## 它是什么

你有几百篇文章散落在文件夹里。它们各自独立，互不相识。

这个系统把每篇文章拆成 5 类**内容单元**（问题、概念、观点、案例、方案），然后：

- 在单元之间建立**关系网络**（回应、解释、证明、冲突）
- 用**主题地图**聚合相关内容
- 用**选题装配**跨主题重组出新文章骨架
- 用**碰撞引擎**把不相关的单元强制合成新想法
- 用**张力发现**找到你自己都没意识到的逻辑矛盾

```
                    ┌─────────────┐
                    │  原始文稿    │
                    └──────┬──────┘
                           │ 抽取
                    ┌──────▼──────┐
              ┌─────┤  内容单元库  ├─────┐
              │     └──────┬──────┘     │
              │            │ 关系       │ 碰撞
        ┌─────▼─────┐ ┌───▼────┐ ┌─────▼─────┐
        │  主题地图  │ │关系网络│ │  创意引擎  │
        └─────┬─────┘ └───┬────┘ └─────┬─────┘
              │            │            │
        ┌─────▼────────────▼────────────▼─────┐
        │           选题装配 / 新文章           │
        └─────────────────────────────────────┘
```

---

## 5 类内容单元

| 类型 | 前缀 | 问什么 | 示例 |
|------|------|--------|------|
| 问题 | `QST` | 读者在问什么？ | "为什么越努力越孤独？" |
| 概念 | `CON` | 这个东西到底是什么？ | "内卷 = 无效竞争的自我强化" |
| 观点 | `OPI` | 你认为怎样？ | "努力的回报被结构性地高估了" |
| 案例 | `CAS` | 发生了什么？ | "某大厂员工连续加班后猝死" |
| 方案 | `SOL` | 怎么做？ | "先识别结构性阻力，再决定投入方向" |

每个单元还携带**脉络字段**——叙事位置、情绪基调、核心意图——让你知道这个单元在原文中扮演什么角色。

---

## 创意引擎

这是系统的核心差异。不只是提取已有内容，而是**生成不存在的想法**。

### ⚡ 碰撞引擎

从不同主题域随机配对单元，强制合成新问题。

```bash
node 07-脚本与工具/collision-engine.js --theme1 教育 --theme2 劳动 --count 10
```

> "工具理性" × "外卖骑手" → 如果外卖骑手是工具理性的极端形态，那教育系统培养的是不是同一种人？

### 🔍 张力发现

扫描所有观点单元，找到隐含的逻辑矛盾。

```bash
node 07-脚本与工具/tension-finder.js
```

> 文章 A 说"努力无用"，文章 B 说"选择比努力重要"——两者都对，但它们之间有一篇未写的文章。

### 🔬 论证模式挖掘

分析你的论证习惯：你最常用什么结构？哪些结构你从没用过？

```bash
node 07-脚本与工具/pattern-miner.js
```

> 你用了 67 次"深层归因"，但从未用过"综合超越"（A 和 B 都不完整，答案是 C）。

### 🎲 随机漫步

从一个孤立节点出发，沿最弱关系走 5 步，发现意想不到的连接。

```bash
node 07-脚本与工具/serendipity-feed.js
```

> 你从"做题家孤独"走到了"食物与阶层"。这两个看似无关的节点之间，可能存在一篇文章。

### 📊 来源产率分析

哪些原始文章产出了最多可复用单元？

```bash
node 07-脚本与工具/source-yield.js
```

> "为什么你越努力越孤独"产出了 5 个单元、8 条关系。"大学生金融扫盲"产出了 5 个单元、0 条关系。

---

## 工作流程

系统按 4 个模式逐档升级，每档有明确的升档闸门：

```
审计模式 ──→ 样本模式 ──→ 批量模式 ──→ 全量模式
   │              │              │              │
   │ 50+文件      │ 15+单元      │ 连续2批      │ 持续
   │ 80000+字     │ 口径稳定     │ 无返工       │ 扩展
   │ 边界明确     │ 索引跑通     │ 误判≤3/30    │
```

默认交付到「系统能用了」，不追求首次全量完成。

---

## 安装

### Claude Code

```bash
claude skill add XN-289/obsidian-content-system
```

### 手动安装

```bash
git clone git@github.com:XN-289/Obsidian-Content-Structuring-System-.git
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

# 6. 生成新想法
node 07-脚本与工具/collision-engine.js
node 07-脚本与工具/tension-finder.js
```

---

## 工程结构

```
{工程根}/
├── AGENTS.md                    # 跨宿主规则
├── CLAUDE.md                    # Claude Code 说明
├── SOURCE_OF_TRUTH.md           # 数据权威索引
├── 00-规则与索引/               # 8 份规则文件
├── 01-原始素材区/               # 原始副本（不可改写）
├── 02-内容单元库/               # 5 类结构化单元
│   ├── 问题单元/ QST-*.md
│   ├── 概念单元/ CON-*.md
│   ├── 观点单元/ OPI-*.md
│   ├── 案例单元/ CAS-*.md
│   └── 方案单元/ SOL-*.md
├── 03-处理状态/                 # 进度、索引、报告
├── 04-模板/                     # 7 份模板
├── 05-主题地图/                 # 主题聚合层
├── 06-选题装配/                 # 面向发布的重组稿
├── 07-脚本与工具/               # 23 个 Node.js 脚本
└── 08-创意工作区/               # 选题库、创意边界地图
```

---

## 全部脚本

| 脚本 | 用途 |
|------|------|
| `init-content-system.js` | 初始化工程骨架 |
| `extract-sample-units.js` | 从文稿抽取内容单元 |
| `generate-unit-draft.js` | 生成单元草稿 |
| `deep-extract.js` | 深度抽取脉络字段 |
| `annotate-narrative-fields.js` | 批量标注脉络字段 |
| `identify-high-value-units.js` | 识别高价值单元 |
| `generate-source-registry.js` | 批量生成来源候选 |
| `rebuild-processing-ledger.js` | 重建原始索引 |
| `generate-link-map.js` | 生成关系索引 |
| `generate-duplicate-candidates.js` | 生成去重候选 |
| `fill-obsidian-links.js` | 补全 Obsidian 双链 |
| `assemble-topic-from-units.js` | 从单元装配选题 |
| `smart-assemble.js` | 智能选题装配 |
| `run-batch.js` | 批量处理原始素材 |
| `run-batch-direct.js` | 直接批量处理 |
| `run-batch-from-file.js` | 从文件列表批量处理 |
| `process-pending-batches.js` | 处理待处理批次 |
| `summarize-system.js` | 输出系统状态总览 |
| **`collision-engine.js`** | **⚡ 碰撞引擎：跨域生成新想法** |
| **`tension-finder.js`** | **🔍 张力发现：找隐含矛盾** |
| **`pattern-miner.js`** | **🔬 论证模式挖掘：分析论证习惯** |
| **`serendipity-feed.js`** | **🎲 随机漫步：发现意外连接** |
| **`source-yield.js`** | **📊 来源产率：分析原始文章价值** |

---

## 项目文件

| 文件 | 用途 |
|------|------|
| `SKILL.md` | Claude Code / Codex skill 定义（决策树结构） |
| `AGENTS.md` | 跨宿主规则 |
| `CLAUDE.md` | Claude Code 说明 |
| `SOURCE_OF_TRUTH.md` | 数据权威索引 |
| `scaffold/` | 新工程初始化文件 |
| `templates/` | 7 份模板 |
| `tools/` | 23 个 Node.js 脚本 |
| `docs/` | 快速启动和验收标准 |

---

## English

**Turn your content archive into a collision-ready, self-growing content unit network.**

Not just organization — generate ideas you never thought of from content you already have.

### Core Capabilities

- **Content Unit Extraction**: 5 types — Questions, Concepts, Opinions, Cases, Solutions
- **Relationship Network**: respond / explain / prove / conflict
- **Topic Maps & Assembly**: cross-pollinate units into new article skeletons
- **Collision Engine**: force synthesis between unrelated units → new questions
- **Tension Finder**: discover implicit contradictions across your opinions
- **Pattern Mining**: analyze your argumentation habits
- **Random Walk**: find unexpected connections through weakest links
- **Source Yield**: which articles produced the most reusable units?

### Install

```bash
claude skill add XN-289/obsidian-content-system
# or
git clone git@github.com:XN-289/Obsidian-Content-Structuring-System-.git
```

---

## 许可

MIT
