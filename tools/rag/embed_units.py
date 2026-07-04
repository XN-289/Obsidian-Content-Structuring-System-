#!/usr/bin/env python3
"""
为所有内容单元计算 embedding 向量，存储到本地 JSON 文件。
使用 BAAI/bge-small-zh-v1.5 中文 embedding 模型。

用法：
  python 07-脚本与工具/rag/embed_units.py              # 首次全量计算
  python 07-脚本与工具/rag/embed_units.py --update      # 增量更新（只处理新增单元）
  python 07-脚本与工具/rag/embed_units.py --model shibing624/text2vec-base-chinese  # 换模型
"""

import json
import os
import sys
import re
import time
import argparse
from pathlib import Path

# ── 路径配置 ──────────────────────────────────────────────
SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent.parent  # 内容结构化系统/
UNIT_ROOT = PROJECT_ROOT / "02-内容单元库"
EMBED_FILE = SCRIPT_DIR / "embeddings.json"
META_FILE = SCRIPT_DIR / "embeddings_meta.json"

UNIT_DIRS = [
    "问题单元", "概念单元", "观点单元", "案例单元", "方案单元",
    "感受单元", "观察单元",
]


def parse_frontmatter(text: str) -> dict:
    """从 Markdown 文件中提取 YAML frontmatter 为字典。"""
    m = re.match(r"^---\n(.*?)\n---", text, re.DOTALL)
    if not m:
        return {}
    fm = {}
    current_key = None
    current_list = None
    for line in m.group(1).split("\n"):
        # 列表项
        if re.match(r"^\s+-\s+", line) and current_key:
            if current_list is None:
                current_list = []
            current_list.append(line.strip().lstrip("- ").strip())
            fm[current_key] = current_list
            continue
        # 键值对
        kv = re.match(r"^(\w[\w_]*):\s*(.*)", line)
        if kv:
            if current_list is not None:
                current_list = None
            current_key = kv.group(1)
            val = kv.group(2).strip()
            if val == "[]" or val == "":
                fm[current_key] = [] if val == "[]" else val
            else:
                fm[current_key] = val
            current_list = None
    return fm


def parse_body(text: str) -> str:
    """提取 frontmatter 之后的正文。"""
    m = re.match(r"^---\n.*?\n---\n?", text, re.DOTALL)
    return text[m.end():] if m else text


def get_section(body: str, heading: str) -> str:
    """提取指定 heading 下的内容。"""
    pattern = rf"## {re.escape(heading)}\n\n(.*?)(?=\n## |$)"
    m = re.search(pattern, body, re.DOTALL)
    return m.group(1).strip() if m else ""


def build_embedding_text(fm: dict, body: str) -> str:
    """
    构建用于 embedding 的文本。
    策略：提取最有语义信息的字段，组合成一段紧凑文本。
    """
    parts = []

    # 标题
    title = fm.get("title", "")
    if title:
        parts.append(title)

    # 核心内容字段（按单元类型）
    for field in ["question_text", "concept_definition", "core_claim",
                   "case_summary", "solution_summary", "feeling_text",
                   "observation_text"]:
        val = fm.get(field, "")
        if val and val not in ("问题原句", "概念定义", "核心判断",
                               "案例摘要", "方案摘要", "感受的原始表达",
                               "观察到的现象描述"):
            parts.append(val)

    # 主题和关键词
    themes = fm.get("themes", [])
    keywords = fm.get("keywords", [])
    if themes:
        parts.append("主题：" + " ".join(themes))
    if keywords:
        parts.append("关键词：" + " ".join(keywords))

    # 正文中的核心内容段落（取前 500 字）
    core = get_section(body, "核心内容")
    if core:
        parts.append(core[:500])

    return " ".join(parts)[:1500]  # 限制总长度


def load_all_units():
    """加载所有内容单元文件。"""
    units = []
    for dir_name in UNIT_DIRS:
        unit_dir = UNIT_ROOT / dir_name
        if not unit_dir.exists():
            continue
        for f in sorted(unit_dir.glob("*.md")):
            try:
                text = f.read_text(encoding="utf-8")
                fm = parse_frontmatter(text)
                body = parse_body(text)
                uid = fm.get("id", f.stem.split("_")[0])
                if not uid:
                    continue
                units.append({
                    "id": uid,
                    "file": str(f.relative_to(PROJECT_ROOT)),
                    "type": fm.get("type", ""),
                    "title": fm.get("title", ""),
                    "themes": fm.get("themes", []),
                    "keywords": fm.get("keywords", []),
                    "emotional_tone": fm.get("emotional_tone", ""),
                    "article_intent": fm.get("article_intent", ""),
                    "narrative_position": fm.get("narrative_position", ""),
                    "source_article_title": fm.get("source_article_title", ""),
                    "embedding_text": build_embedding_text(fm, body),
                })
            except Exception as e:
                print(f"  跳过 {f.name}: {e}", file=sys.stderr)
    return units


def load_existing_embeddings() -> dict:
    """加载已有的 embedding 结果。"""
    if not EMBED_FILE.exists():
        return {}
    with open(EMBED_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def save_embeddings(embeddings: dict, meta: dict):
    """保存 embedding 结果。"""
    with open(EMBED_FILE, "w", encoding="utf-8") as f:
        json.dump(embeddings, f, ensure_ascii=False)
    with open(META_FILE, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)


def main():
    parser = argparse.ArgumentParser(description="为内容单元计算 embedding")
    parser.add_argument("--update", action="store_true",
                        help="增量模式：只处理新增单元")
    parser.add_argument("--model", default="BAAI/bge-small-zh-v1.5",
                        help="embedding 模型名称")
    parser.add_argument("--batch-size", type=int, default=64,
                        help="批处理大小")
    args = parser.parse_args()

    print(f"正在加载模型: {args.model} ...")
    from sentence_transformers import SentenceTransformer
    model = SentenceTransformer(args.model)
    print(f"模型加载完成，维度: {model.get_sentence_embedding_dimension()}")

    print("正在扫描内容单元...")
    units = load_all_units()
    print(f"共发现 {len(units)} 个内容单元")

    existing = load_existing_embeddings() if args.update else {}
    if existing:
        print(f"已有 {len(existing)} 个 embedding，进入增量模式")
        new_units = [u for u in units if u["id"] not in existing]
        print(f"需新增 {len(new_units)} 个 embedding")
    else:
        new_units = units

    if not new_units:
        print("所有单元已有 embedding，无需更新")
        return

    # 构建 embedding 文本
    texts = [u["embedding_text"] for u in new_units]
    ids = [u["id"] for u in new_units]

    # 分批计算
    all_embeddings = {}
    batch_size = args.batch_size
    total_batches = (len(texts) + batch_size - 1) // batch_size

    for i in range(0, len(texts), batch_size):
        batch_texts = texts[i:i + batch_size]
        batch_ids = ids[i:i + batch_size]
        batch_num = i // batch_size + 1

        print(f"  计算 batch {batch_num}/{total_batches} "
              f"({len(batch_texts)} 条)...")

        embeddings = model.encode(
            batch_texts,
            normalize_embeddings=True,
            show_progress_bar=False,
        )

        for uid, emb in zip(batch_ids, embeddings):
            all_embeddings[uid] = emb.tolist()

    # 合并已有和新增
    result = {**existing, **all_embeddings}

    meta = {
        "model": args.model,
        "dimension": model.get_sentence_embedding_dimension(),
        "total_units": len(result),
        "updated_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "unit_files": {u["id"]: u["file"] for u in units},
        "unit_meta": {
            u["id"]: {
                "title": u["title"],
                "type": u["type"],
                "themes": u["themes"],
                "emotional_tone": u["emotional_tone"],
                "source_article_title": u["source_article_title"],
            }
            for u in units
        },
    }

    save_embeddings(result, meta)
    print(f"\n完成！共 {len(result)} 个 embedding 已保存到:")
    print(f"  向量: {EMBED_FILE}")
    print(f"  元数据: {META_FILE}")


if __name__ == "__main__":
    main()
