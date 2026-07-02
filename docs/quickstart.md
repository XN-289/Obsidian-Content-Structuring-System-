# Quickstart

## 定位

`obsidian-content-system` 是一个 Obsidian 友好的内容结构化系统。

它适合这类用户：

- 本地已经积累了大量文稿、推文、课程稿、案例素材
- 不只是想改一篇内容，而是想把旧内容变成可复用资产
- 愿意先做样本验证，再逐步推进批量结构化

它不适合这类用户：

- 只有零散素材
- 只想优化单篇内容
- 还没有明确边界就想一口气全量处理

## 安装

### Claude Code

```bash
claude skill add XN-289/obsidian-content-system
```

### 手动安装

```bash
git clone git@github.com:XN-289/Obsidian-based-content-structuring-system.git
```

将 `scaffold/root/` 下的文件复制到你的新工程根目录，将 `scaffold/rules/` 下的文件复制到 `00-规则与索引/`。

## 最短启动链路

### 1. 初始化新工程

```bash
node tools/init-content-system.js /你的/新工程目录
```

### 2. 复制首批样本文稿

把 `3` 到 `5` 篇代表性文稿复制到：

`01-原始素材区/完整副本/`

优先级：

- 已经有清晰标题、分段、小标题的 `Markdown`
- 已经带有「核心观点提炼」「概念定义」「适用场景」之类区块的主稿
- 不要先拿导出版 `HTML` 做首批验证

### 3. 生成来源候选与原始索引

```bash
cd /你的/新工程目录
node 07-脚本与工具/generate-source-registry.js
node 07-脚本与工具/rebuild-processing-ledger.js
```

### 4. 自动抽取首批样本

```bash
node 07-脚本与工具/extract-sample-units.js --files '完整副本/路径1.md,完整副本/路径2.md,完整副本/路径3.md'
```

首批验证不要只挑同一种稿子。至少覆盖不同主题方向、不同文章结构、不同内容类型。

### 5. 跑校验链路

```bash
node 07-脚本与工具/generate-link-map.js
node 07-脚本与工具/generate-duplicate-candidates.js
node 07-脚本与工具/fill-obsidian-links.js
node 07-脚本与工具/summarize-system.js
```

### 6. 用真实单元重组一个新选题

手工指定单元：

```bash
node 07-脚本与工具/assemble-topic-from-units.js \
  --title '你的选题标题' \
  --question 'QST-ID1,QST-ID2' \
  --concept 'CON-ID1' \
  --opinion 'OPI-ID1' \
  --case 'CAS-ID1' \
  --solution 'SOL-ID1'
```

按选题标题自动推荐：

```bash
node 07-脚本与工具/assemble-topic-from-units.js \
  --title '你的选题标题' \
  --auto \
  --top 3
```

## 跑完之后应该看到什么

- `02-内容单元库/` 里出现第一批内容单元
- `05-主题地图/` 里出现主题地图
- `06-选题装配/` 里出现装配稿
- `03-处理状态/` 里出现来源候选、原始索引、待处理清单、关系索引、去重候选和状态总览

## 先看哪里

新工程初始化后，优先阅读：

1. `README.md`
2. `SOURCE_OF_TRUTH.md`
3. `03-处理状态/处理状态总览.md`
