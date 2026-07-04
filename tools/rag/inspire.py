#!/usr/bin/env python3
"""
灵感启动器：完整的创意工作流编排。

这是你在 08-创意工作区写东西时的核心入口。
输入一个想法、一个关键词、或者一个困惑，系统会：
1. 从 RAG 知识库中找到语义相近的素材
2. 发现跨域碰撞的意外关联
3. 推荐可复用的单元组合
4. 输出一个文章框架建议

用法：
  # 给一个想法，系统帮你找素材
  python inspire.py "做题家为什么不会作弊"

  # 给一个模糊的方向
  python inspire.py "年轻人的孤独"

  # 指定文章类型
  python inspire.py "食堂里的阶层" --type 矛盾揭示型

  # 指定情绪基调
  python inspire.py "高考失利" --tone 刺痛

  # 纯碰撞模式：不给方向，随机发现
  python inspire.py --surprise
"""

import json
import argparse
import random
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
EMBED_FILE = SCRIPT_DIR / "embeddings.json"
META_FILE = SCRIPT_DIR / "embeddings_meta.json"
OUTPUT_DIR = Path(__file__).resolve().parent.parent.parent / "08-创意工作区"


def load_data():
    if not EMBED_FILE.exists():
        print("错误：embedding 文件不存在。请先运行 embed_units.py",
              file=sys.stderr)
        sys.exit(1)
    with open(EMBED_FILE, "r", encoding="utf-8") as f:
        embeddings = json.load(f)
    with open(META_FILE, "r", encoding="utf-8") as f:
        meta = json.load(f)
    return embeddings, meta


def cosine_similarity(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = sum(x * x for x in a) ** 0.5
    norm_b = sum(x * x for x in b) ** 0.5
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def find_related(query_vec, embeddings, meta, top_k=5,
                 unit_type=None, tone=None):
    """找到语义最相关的单元。"""
    results = []
    um = meta.get("unit_meta", {})
    for uid, vec in embeddings.items():
        m = um.get(uid, {})
        if unit_type and unit_type not in m.get("type", ""):
            continue
        if tone and m.get("emotional_tone", "") != tone:
            continue
        score = cosine_similarity(query_vec, vec)
        results.append((uid, score))
    results.sort(key=lambda x: x[1], reverse=True)
    return results[:top_k]


def find_collision_for(query_vec, embeddings, meta, query_id, top_k=3):
    """为查询找到最佳跨域碰撞。"""
    results = []
    um = meta.get("unit_meta", {})
    query_themes = set(um.get(query_id, {}).get("themes", []))
    for uid, vec in embeddings.items():
        if uid == query_id:
            continue
        themes = set(um.get(uid, {}).get("themes", []))
        if query_themes & themes:
            continue  # 跳过同主题
        score = cosine_similarity(query_vec, vec)
        # 跨域碰撞：语义相似但领域不同
        results.append((uid, score + 0.05))
    results.sort(key=lambda x: x[1], reverse=True)
    return results[:top_k]


def pick_by_type(results, meta, unit_type):
    """从结果中挑出指定类型的单元。"""
    um = meta.get("unit_meta", {})
    for uid, score in results:
        if unit_type in um.get(uid, {}).get("type", ""):
            return uid, score
    return None, 0


def generate_framework(query, related, collisions, meta):
    """生成文章框架建议。"""
    um = meta.get("unit_meta", {})

    # 按类型分组
    by_type = {}
    for uid, score in related:
        t = um.get(uid, {}).get("type", "")
        by_type.setdefault(t, []).append((uid, score, um.get(uid, {})))

    framework = {
        "query": query,
        "素材": {
            "问题": [],
            "概念": [],
            "观点": [],
            "案例": [],
            "方案": [],
        },
        "碰撞": [],
        "建议结构": [],
    }

    # 填充素材
    type_map = {
        "问题单元": "问题", "概念单元": "概念", "观点单元": "观点",
        "案例单元": "案例", "方案单元": "方案",
    }
    for uid, score, m in related:
        for t_key, t_label in type_map.items():
            if t_key in m.get("type", ""):
                framework["素材"][t_label].append({
                    "id": uid,
                    "title": m.get("title", ""),
                    "score": round(score, 4),
                    "source": m.get("source_article_title", ""),
                })

    # 填充碰撞
    for uid, score in collisions:
        m = um.get(uid, {})
        framework["碰撞"].append({
            "id": uid,
            "title": m.get("title", ""),
            "score": round(score, 4),
            "source": m.get("source_article_title", ""),
            "themes": m.get("themes", []),
        })

    return framework


def format_output(framework, meta):
    """格式化输出。"""
    lines = []
    lines.append(f"# 灵感卡片：{framework['query']}")
    lines.append("")
    lines.append("## 找到的相关素材")
    lines.append("")

    for label in ["问题", "概念", "观点", "案例", "方案"]:
        items = framework["素材"].get(label, [])
        if items:
            lines.append(f"### {label}")
            lines.append("")
            for item in items[:3]:
                lines.append(f"- [{item['id']}] {item['title']}")
                lines.append(f"  来源: {item['source']}  |  相似度: {item['score']}")
            lines.append("")

    if framework["碰撞"]:
        lines.append("## 跨域碰撞（意外关联）")
        lines.append("")
        lines.append("这些单元来自不同领域，但语义上有微妙的联系——")
        lines.append("它们放在一起可能会产生新的想法。")
        lines.append("")
        for item in framework["碰撞"]:
            themes_str = "、".join(item.get("themes", [])[:3])
            lines.append(f"- [{item['id']}] {item['title']}")
            lines.append(f"  来源: {item['source']}  |  领域: {themes_str}")
        lines.append("")

    lines.append("## 接下来你可以")
    lines.append("")
    lines.append("1. 读一读上面的素材，看哪个角度最让你有感觉")
    lines.append("2. 试试把碰撞单元和你的原始想法放在一起")
    lines.append("3. 用 `/write` 命令开始写作，系统会自动引用相关素材")
    lines.append("")

    return "\n".join(lines)


def save_inspiration(content, query):
    """保存灵感卡片到创意工作区。"""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    # 找到下一个序号
    existing = list(OUTPUT_DIR.glob("灵感-*.md"))
    next_num = len(existing) + 1
    filename = f"灵感-{next_num:02d}-{query[:20].replace(' ', '-')}.md"
    filepath = OUTPUT_DIR / filename
    filepath.write_text(content, encoding="utf-8")
    return filepath


def main():
    parser = argparse.ArgumentParser(
        description="灵感启动器：输入想法，找到素材和碰撞")
    parser.add_argument("query", nargs="?", help="你的想法或关键词")
    parser.add_argument("--type", type=str, help="指定文章类型")
    parser.add_argument("--tone", type=str, help="指定情绪基调")
    parser.add_argument("--surprise", action="store_true",
                        help="随机碰撞模式")
    parser.add_argument("--no-save", action="store_true",
                        help="不保存文件")
    parser.add_argument("--json", action="store_true", help="JSON 输出")

    args = parser.parse_args()

    if not args.query and not args.surprise:
        parser.print_help()
        sys.exit(1)

    embeddings, meta = load_data()
    um = meta.get("unit_meta", {})

    if args.surprise:
        # 随机碰撞模式
        all_ids = list(embeddings.keys())
        anchor = random.choice(all_ids)
        query_vec = embeddings[anchor]
        query = f"随机碰撞：{um.get(anchor, {}).get('title', anchor)}"
        related = [(anchor, 1.0)]
        collisions = find_collision_for(
            query_vec, embeddings, meta, anchor, top_k=5)
    else:
        # 实时编码查询
        from sentence_transformers import SentenceTransformer
        model_name = meta.get("model", "BAAI/bge-small-zh-v1.5")
        model = SentenceTransformer(model_name)
        query_vec = model.encode(
            [args.query], normalize_embeddings=True
        )[0].tolist()
        query = args.query

        # 找相关素材
        related = find_related(
            query_vec, embeddings, meta, top_k=15,
            unit_type=args.type, tone=args.tone,
        )

        # 找碰撞（取最相关的单元作为锚点）
        if related:
            anchor_id = related[0][0]
            collisions = find_collision_for(
                query_vec, embeddings, meta, anchor_id, top_k=5)
        else:
            collisions = []

    # 生成框架
    framework = generate_framework(query, related, collisions, meta)

    if args.json:
        print(json.dumps(framework, ensure_ascii=False, indent=2))
    else:
        output = format_output(framework, meta)
        print(output)

        if not args.no_save:
            filepath = save_inspiration(output, query)
            print(f"已保存到: {filepath}")


if __name__ == "__main__":
    main()
