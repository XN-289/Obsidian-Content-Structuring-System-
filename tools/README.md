# 脚本与工具

内容结构化系统的核心处理脚本。

## 核心脚本

| 脚本 | 用途 |
|------|------|
| `init-content-system.js` | 初始化内容结构化系统目录结构 |
| `extract-sample-units.js` | 从原始素材中抽取样本内容单元 |
| `generate-unit-draft.js` | 生成内容单元草稿 |
| `deep-extract.js` | 深度抽取内容单元的脉络字段 |
| `annotate-narrative-fields.js` | 批量标注脉络字段 |
| `identify-high-value-units.js` | 识别高价值内容单元 |

## 索引与校验

| 脚本 | 用途 |
|------|------|
| `generate-source-registry.js` | 批量生成来源注册候选 |
| `rebuild-processing-ledger.js` | 重建原始素材索引与待处理清单 |
| `generate-link-map.js` | 生成单元间链接地图 |
| `generate-duplicate-candidates.js` | 生成去重候选索引 |
| `fill-obsidian-links.js` | 补全 Obsidian 双链 |

## 装配与批量

| 脚本 | 用途 |
|------|------|
| `assemble-topic-from-units.js` | 从内容单元装配主题地图与选题 |
| `smart-assemble.js` | 智能选题装配 |
| `run-batch.js` | 批量处理原始素材 |
| `run-batch-direct.js` | 直接批量处理（不经过队列） |
| `run-batch-from-file.js` | 从文件列表批量处理 |
| `process-pending-batches.js` | 处理待处理批次 |
| `summarize-system.js` | 生成系统状态摘要 |

## 创意引擎

| 脚本 | 用途 |
|------|------|
| `collision-engine.js` | ⚡ 碰撞引擎：跨域配对生成新问题种子 |
| `tension-finder.js` | 🔍 张力发现：找观点单元中隐含的逻辑矛盾 |
| `pattern-miner.js` | 🔬 论证模式挖掘：分析你的论证结构习惯 |
| `serendipity-feed.js` | 🎲 随机漫步：沿最弱关系走，发现意外连接 |
| `source-yield.js` | 📊 来源产率：分析哪些原始文章产出最多可复用单元 |

## 使用方式

所有脚本通过 Node.js 运行：

```bash
cd 内容结构化系统/07-脚本与工具
node <脚本名>.js --help
```

## 注意事项

- 运行前确保 `01-原始素材区/完整副本/` 中有原始素材
- 批量处理脚本会修改 `02-内容单元库` 中的文件，建议先备份
- 脚本之间的依赖关系：`init` → `extract` → `run-batch` → `deep-extract` → `annotate`
