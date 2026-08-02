<div align="center">

# 🧬 Obsidian Content Structuring System

**把散落的文稿变成可碰撞、可生长的内容单元网络。**

不只是整理——是用已有内容生成你从未想过的新想法。

[English](#english) · [安装](#安装) · [创意引擎](#创意引擎)

</div>

---

## 它是什么

你有大量文章散落在文件夹里。它们各自独立，互不相识。

这个系统把每篇文章拆成 **7 类内容单元**，然后通过语义检索、关系网络、跨域碰撞和认知拓展，从已有内容中生成新的选题、新的角度、新的论证。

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

## 7 类内容单元

**分析型（论证用）：**

| 类型 | 前缀 | 问什么 |
|------|------|--------|
| 问题 | `QST` | 读者在问什么？ |
| 概念 | `CON` | 这个东西到底是什么？ |
| 观点 | `OPI` | 你认为怎样？ |
| 案例 | `CAS` | 发生了什么？ |
| 方案 | `SOL` | 怎么做？（可选） |

**感受型（素材用）：**

| 类型 | 前缀 | 问什么 |
|------|------|--------|
| 感受 | `FEE` | 你在感受什么？ |
| 观察 | `OBS` | 你注意到了什么？ |

每个单元携带**脉络字段**——叙事位置、情绪基调、核心意图——记录这个单元在原文中扮演什么角色。

---

## 三层创意引擎

### 第一层：RAG 语义检索

基于 embedding 向量的语义搜索。不是关键词匹配，是理解你问的东西。

```bash
# 初始化（首次）
pip install sentence-transformers
python tools/rag/embed_units.py

# 文本检索
python tools/rag/retrieve.py --query "规训与教育"

# 找相似单元
python tools/rag/retrieve.py --unit OPI-EXAMPLE-001

# 增量更新（新增单元后）
python tools/rag/embed_units.py --update
```

技术栈：BAAI/bge-small-zh-v1.5（512 维中文 embedding）+ 余弦相似度

### 第二层：跨域碰撞

从不同主题域随机配对单元，强制合成新问题。把不相关的概念撞在一起，生成你从未想过的角度。

```bash
# 灵感启动器
python tools/rag/inspire.py "做题家为什么不会作弊"

# 随机碰撞（不知道写什么时）
python tools/rag/inspire.py --surprise

# 指定情绪基调
python tools/rag/inspire.py "高考失利" --tone 刺痛

# 批量跨域碰撞
python tools/rag/collide.py --top 20
```

### 第三层：认知拓展

RAG 在**已知单元之间**找关联。认知拓展引擎从**外部知识库**引入你的单元里不存在的新概念。

内置知识库覆盖 25 个学科方向、69 个核心概念、20+ 位理论家。每个概念带有碰撞提示，直接关联写作主题。

```bash
# 认知画像：你的话题覆盖热力图
python tools/cognitive-expand.py --profile

# 盲区探测：你没碰过的学科、没用过的理论
python tools/cognitive-expand.py --blindspots

# 概念碰撞：外部知识 + 你的已有单元
python tools/cognitive-expand.py "程序正义"
```

### 其他创意工具

| 工具 | 功能 |
|------|------|
| `node tools/collision-engine.js` | ⚡ 碰撞引擎：跨域生成新问题 |
| `node tools/tension-finder.js` | 🔍 张力发现：找自己观点中的隐含矛盾 |
| `node tools/pattern-miner.js` | 🔬 论证模式挖掘：分析你的论证习惯 |
| `node tools/serendipity-feed.js` | 🎲 随机漫步：沿最弱关系发现意外连接 |
| `node tools/source-yield.js` | 📊 来源产率：哪些文章产出了最多可复用单元 |

---

## 工作流程

系统按 4 个模式逐档升级：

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
git clone git@github.com:XN-289/Obsidian-Content-Structuring-System-skill.git
```

### 最短启动链路

```bash
# 1. 初始化新工程
node tools/init-content-system.js /你的/新工程目录

# 2. 放入 3-5 篇代表性文稿到 01-原始素材区/完整副本/

# 3. 创建索引
cd /你的/新工程目录
node tools/generate-source-registry.js
node tools/rebuild-processing-ledger.js

# 4. 抽取首批内容单元
node tools/extract-sample-units.js --files '完整副本/文件1.md,完整副本/文件2.md'

# 5. 校验
node tools/generate-link-map.js
node tools/generate-duplicate-candidates.js
node tools/fill-obsidian-links.js
node tools/summarize-system.js

# 6. 计算 embedding + 生成新想法
pip install sentence-transformers
python tools/rag/embed_units.py
python tools/rag/inspire.py --surprise
```

先看 `examples/` 目录里的示例单元，了解格式。

---

## 工程结构

```
{工程根}/
├── AGENTS.md / CLAUDE.md / SOURCE_OF_TRUTH.md
├── 00-规则与索引/               # 8 份规则文件
├── 01-原始素材区/               # 原始副本（不可改写）
│   └── 完整副本/                # 你的文章放这里
├── 02-内容单元库/               # 7 类结构化单元
│   ├── 问题单元/ QST-*.md
│   ├── 概念单元/ CON-*.md
│   ├── 观点单元/ OPI-*.md
│   ├── 案例单元/ CAS-*.md
│   ├── 方案单元/ SOL-*.md
│   ├── 感受单元/ FEE-*.md
│   └── 观察单元/ OBS-*.md
├── 03-处理状态/                 # 进度、索引、报告
├── 04-模板/                     # 7 份单元模板
├── 05-主题地图/                 # 主题聚合层
├── 06-选题装配/                 # 面向发布的重组稿
├── 07-脚本与工具/               # 30 个脚本（25 JS + 5 Python）
│   └── rag/                     # embedding / 检索 / 碰撞 / 灵感
└── 08-创意工作区/               # 选题库、草稿、成文
```

---

## 全部脚本

| 脚本 | 用途 |
|------|------|
| `init-content-system.js` | 初始化工程骨架 |
| `extract-sample-units.js` | 从文稿自动抽取内容单元 |
| `generate-unit-draft.js` | 生成单元草稿 |
| `deep-extract.js` | 深度抽取脉络字段 |
| `annotate-narrative-fields.js` | 批量标注脉络字段 |
| `identify-high-value-units.js` | 识别高价值单元 |
| `generate-source-registry.js` | 批量生成来源候选 |
| `rebuild-processing-ledger.js` | 重建原始索引 |
| `generate-link-map.js` | 生成关系索引 |
| `generate-duplicate-candidates.js` | 生成去重候选 |
| `fill-obsidian-links.js` | 补全 Obsidian 双向链接 |
| `assemble-topic-from-units.js` | 从单元装配选题 |
| `smart-assemble.js` | 智能选题装配 |
| `run-batch.js` | 批量处理原始素材 |
| `run-batch-direct.js` | 直接批量处理 |
| `run-batch-from-file.js` | 从文件列表批量处理 |
| `process-pending-batches.js` | 处理待处理批次 |
| `summarize-system.js` | 输出系统状态总览 |
| `collision-engine.js` | ⚡ 碰撞引擎 |
| `tension-finder.js` | 🔍 张力发现 |
| `pattern-miner.js` | 🔬 论证模式挖掘 |
| `serendipity-feed.js` | 🎲 随机漫步 |
| `source-yield.js` | 📊 来源产率分析 |
| **`rag/embed_units.py`** | **计算/更新 embedding 向量** |
| **`rag/retrieve.py`** | **语义检索** |
| **`rag/collide.py`** | **跨域碰撞** |
| **`rag/inspire.py`** | **灵感启动器** |
| **`cognitive-expand.py`** | **🧠 认知拓展引擎** |

---

## 仓库文件

| 文件 | 用途 |
|------|------|
| `SKILL.md` | Claude Code skill 定义 |
| `README.md` | 本文件 |
| `AGENTS.md` / `CLAUDE.md` | Agent 规则 |
| `SOURCE_OF_TRUTH.md` | 数据权威索引 |
| `scaffold/` | 新工程初始化文件（规则 + 根文件） |
| `templates/` | 7 种单元模板 + 选题装配 + 主题地图 |
| `tools/` | 25 个 JS + 5 个 Python 脚本 |
| `examples/` | 5 个示例单元（全类型覆盖） |
| `docs/` | 快速启动 + 验收标准 |

---

## English

**Turn your content archive into a collision-ready, self-growing content unit network.**

### What it does

- **7 Content Unit Types**: Questions, Concepts, Opinions, Cases, Solutions + Feelings, Observations
- **RAG Semantic Search**: BGE-small-zh embedding (512d) + cosine similarity
- **Cross-Domain Collision**: Force-synthesize unrelated units into new ideas
- **Cognitive Expansion**: 25 disciplines, 69 concepts, 20+ theorists as external knowledge base
- **Relationship Network**: 10 relation types (logical: respond/explain/prove/conflict + semantic: facet/progression/resonance/irony/variant/metaphor)
- **Topic Maps & Assembly**: Cross-pollinate units into article skeletons

### Install

```bash
claude skill add XN-289/obsidian-content-system
# or
git clone git@github.com:XN-289/Obsidian-Content-Structuring-System-skill.git
```

---

## 许可

MIT
