#!/usr/bin/env python3
"""
RAG 检索引擎：基于 embedding 向量的内容单元语义检索。

用法：
  # 以文本查询
  python retrieve.py --query "做题家为什么不会作弊"

  # 以单元 ID 查询（找相似单元）
  python retrieve.py --unit OPI-20260603-001

  # 跨域碰撞（找不同主题的配对）
  python retrieve.py --unit OPI-20260603-001 --collision

  # 指定返回数量
  python retrieve.py --query "孤独" --top 10

  # 按情绪过滤
  python retrieve.py --query "焦虑" --tone 刺痛

  # 按类型过滤
  python retrieve.py --query "规训" --type 概念单元

  # JSON 输出（供其他脚本调用）
  python retrieve.py --query "孤独" --json
"""

import json
import argparse
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
EMBED_FILE = SCRIPT_DIR / "embeddings.json"
META_FILE = SCRIPT_DIR / "embeddings_meta.json"


def load_data():
    if not EMBED_FILE.exists() or not META_FILE.exists():
        print("错误：embedding 文件不存在。请先运行 embed_units.py", file=sys.stderr)
        sys.exit(1)
    with open(EMBED_FILE, "r", encoding="utf-8") as f:
        embeddings = json.load(f)
    with open(META_FILE, "r", encoding="utf-8") as f:
        meta = json.load(f)
    return embeddings, meta


def cosine_similarity(a, b):
    """计算两个向量的余弦相似度。"""
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = sum(x * x for x in a) ** 0.5
    norm_b = sum(x * x for x in b) ** 0.5
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def find_similar(query_vec, embeddings, meta, top_k=10,
                 exclude_id=None, tone_filter=None, type_filter=None,
                 theme_filter=None, collision_mode=False):
    """
    找到与 query_vec 最相似的单元。

    collision_mode=True 时，优先返回不同主题域的配对。
    """
    results = []
    unit_meta = meta.get("unit_meta", {})

    for uid, vec in embeddings.items():
        if uid == exclude_id:
            continue

        um = unit_meta.get(uid, {})

        # 过滤
        if tone_filter and um.get("emotional_tone", "") != tone_filter:
            continue
        if type_filter and type_filter not in um.get("type", ""):
            continue
        if theme_filter:
            themes = um.get("themes", [])
            if not any(theme_filter in t for t in themes):
                continue

        score = cosine_similarity(query_vec, vec)

        # collision 模式：不同主题加分，同主题减分
        if collision_mode and exclude_id:
            ex_meta = unit_meta.get(exclude_id, {})
            ex_themes = set(ex_meta.get("themes", []))
            cur_themes = set(um.get("themes", []))
            overlap = len(ex_themes & cur_themes)
            if overlap > 0:
                score -= 0.1 * overlap  # 同主题惩罚
            else:
                score += 0.05  # 跨域加分

        results.append((uid, score))

    results.sort(key=lambda x: x[1], reverse=True)
    return results[:top_k]


def format_result(uid, score, meta):
    """格式化单条结果。"""
    um = meta.get("unit_meta", {}).get(uid, {})
    title = um.get("title", "未知")
    unit_type = um.get("type", "")
    tone = um.get("emotional_tone", "")
    source = um.get("source_article_title", "")
    themes = um.get("themes", [])
    file_path = meta.get("unit_files", {}).get(uid, "")

    return {
        "id": uid,
        "score": round(score, 4),
        "title": title,
        "type": unit_type,
        "tone": tone,
        "source": source,
        "themes": themes,
        "file": file_path,
    }


def print_human_readable(results, meta, query_desc=""):
    """人类可读的输出格式。"""
    print(f"\n{'='*60}")
    if query_desc:
        print(f"查询：{query_desc}")
    print(f"返回 {len(results)} 条结果")
    print(f"{'='*60}\n")

    for i, (uid, score) in enumerate(results, 1):
        r = format_result(uid, score, meta)
        print(f"[{i}] {r['title']}")
        print(f"    ID: {r['id']}  |  类型: {r['type']}  |  "
              f"情绪: {r['tone']}  |  相似度: {r['score']}")
        print(f"    来源: {r['source']}")
        if r['themes']:
            print(f"    主题: {', '.join(r['themes'])}")
        print()


def main():
    parser = argparse.ArgumentParser(
        description="RAG 检索引擎：语义搜索内容单元")
    parser.add_argument("--query", type=str, help="文本查询")
    parser.add_argument("--unit", type=str, help="以单元 ID 查询")
    parser.add_argument("--top", type=int, default=10, help="返回数量")
    parser.add_argument("--tone", type=str, help="按情绪过滤")
    parser.add_argument("--type", type=str, help="按类型过滤")
    parser.add_argument("--theme", type=str, help="按主题过滤")
    parser.add_argument("--collision", action="store_true",
                        help="跨域碰撞模式")
    parser.add_argument("--json", action="store_true", help="JSON 输出")

    args = parser.parse_args()

    if not args.query and not args.unit:
        parser.print_help()
        sys.exit(1)

    embeddings, meta = load_data()

    # 确定查询向量
    if args.query:
        # 实时编码查询文本
        from sentence_transformers import SentenceTransformer
        model_name = meta.get("model", "BAAI/bge-small-zh-v1.5")
        model = SentenceTransformer(model_name)
        query_vec = model.encode(
            [args.query], normalize_embeddings=True
        )[0].tolist()
        query_desc = f"文本查询：{args.query}"
        exclude_id = None
    else:
        if args.unit not in embeddings:
            print(f"错误：单元 {args.unit} 不存在", file=sys.stderr)
            sys.exit(1)
        query_vec = embeddings[args.unit]
        query_desc = f"单元查询：{args.unit}"
        exclude_id = args.unit

    results = find_similar(
        query_vec, embeddings, meta,
        top_k=args.top,
        exclude_id=exclude_id,
        tone_filter=args.tone,
        type_filter=args.type,
        theme_filter=args.theme,
        collision_mode=args.collision,
    )

    if args.json:
        output = [format_result(uid, score, meta) for uid, score in results]
        print(json.dumps(output, ensure_ascii=False, indent=2))
    else:
        print_human_readable(results, meta, query_desc)


if __name__ == "__main__":
    main()
