#!/usr/bin/env python3
"""
语义碰撞引擎：基于 embedding 的跨域碰撞，发现意外的内容关联。

与 collide-units.js 的关键词匹配不同，这个版本使用 embedding 向量
进行真正的语义理解——即使两个单元没有共享关键词，只要语义相近
且来自不同领域，就能发现碰撞。

用法：
  # 默认：生成 20 个碰撞卡片
  python collide.py

  # 指定数量
  python collide.py --top 30

  # 以特定单元为锚点，找它的最佳碰撞
  python collide.py --anchor OPI-20260603-001

  # JSON 输出
  python collide.py --json
"""

import json
import argparse
import random
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
EMBED_FILE = SCRIPT_DIR / "embeddings.json"
META_FILE = SCRIPT_DIR / "embeddings_meta.json"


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


def get_themes(meta, uid):
    return set(meta.get("unit_meta", {}).get(uid, {}).get("themes", []))


def get_type(meta, uid):
    return meta.get("unit_meta", {}).get(uid, {}).get("type", "")


def get_tone(meta, uid):
    return meta.get("unit_meta", {}).get(uid, {}).get("emotional_tone", "")


def get_source(meta, uid):
    return meta.get("unit_meta", {}).get(uid, {}).get(
        "source_article_title", "")


def get_title(meta, uid):
    return meta.get("unit_meta", {}).get(uid, {}).get("title", "")


def tone_complement(t1, t2):
    """情绪互补得分。"""
    complement_pairs = {
        ("刺痛", "共情"), ("刺痛", "释然"),
        ("紧迫", "冷静"), ("紧迫", "释然"),
        ("幽默", "冷峻"), ("幽默", "刺痛"),
        ("好奇", "冷静"), ("好奇", "幽默"),
        ("温暖", "冷峻"), ("温暖", "刺痛"),
    }
    pair = (t1, t2) if (t1, t2) in complement_pairs else (t2, t1)
    return 3 if pair in complement_pairs else 0


def type_diversity(t1, t2):
    """不同类型加分。"""
    return 2 if t1 != t2 else 0


def compute_collision_score(vec_a, vec_b, themes_a, themes_b,
                            tone_a, tone_b, type_a, type_b,
                            source_a, source_b):
    """计算碰撞分数。"""
    # 基础语义相似度（0-1 → 0-50）
    sim = cosine_similarity(vec_a, vec_b)
    score = sim * 50

    # 跨域加分（主题完全不重叠）
    overlap = len(themes_a & themes_b)
    if overlap == 0:
        score += 8  # 完全不同领域，碰撞价值高
    elif overlap <= 1:
        score += 3  # 少量重叠
    else:
        score -= 2 * overlap  # 太多重叠，碰撞价值低

    # 情绪互补
    score += tone_complement(tone_a, tone_b)

    # 类型多样性
    score += type_diversity(type_a, type_b)

    # 不同来源加分
    if source_a != source_b:
        score += 4

    return score


def find_collisions(embeddings, meta, top_k=20, anchor_id=None,
                    seed=None):
    """发现跨域碰撞。"""
    unit_meta = meta.get("unit_meta", {})
    all_ids = list(embeddings.keys())

    if seed is not None:
        random.seed(seed)

    if anchor_id:
        # 以特定单元为锚点
        if anchor_id not in embeddings:
            print(f"错误：单元 {anchor_id} 不存在", file=sys.stderr)
            sys.exit(1)
        candidates = [uid for uid in all_ids if uid != anchor_id]
    else:
        # 采样策略：每个主题域最多取 10 个单元
        theme_groups = {}
        for uid in all_ids:
            themes = get_themes(meta, uid)
            primary = list(themes)[0] if themes else "未分类"
            theme_groups.setdefault(primary, []).append(uid)

        sampled = []
        for group_uids in theme_groups.values():
            n = min(10, len(group_uids))
            sampled.extend(random.sample(group_uids, n))

        # 生成所有跨域配对
        candidates = sampled

    pairs = []
    if anchor_id:
        for uid in candidates:
            score = compute_collision_score(
                embeddings[anchor_id], embeddings[uid],
                get_themes(meta, anchor_id), get_themes(meta, uid),
                get_tone(meta, anchor_id), get_tone(meta, uid),
                get_type(meta, anchor_id), get_type(meta, uid),
                get_source(meta, anchor_id), get_source(meta, uid),
            )
            pairs.append((anchor_id, uid, score))
    else:
        for i in range(len(candidates)):
            for j in range(i + 1, len(candidates)):
                uid_a, uid_b = candidates[i], candidates[j]
                themes_a = get_themes(meta, uid_a)
                themes_b = get_themes(meta, uid_b)
                # 必须来自不同主题域
                if themes_a & themes_b:
                    continue
                score = compute_collision_score(
                    embeddings[uid_a], embeddings[uid_b],
                    themes_a, themes_b,
                    get_tone(meta, uid_a), get_tone(meta, uid_b),
                    get_type(meta, uid_a), get_type(meta, uid_b),
                    get_source(meta, uid_a), get_source(meta, uid_b),
                )
                pairs.append((uid_a, uid_b, score))

    pairs.sort(key=lambda x: x[2], reverse=True)
    return pairs[:top_k]


def format_card(idx, uid_a, uid_b, score, meta, embeddings):
    """生成碰撞卡片。"""
    um_a = meta.get("unit_meta", {}).get(uid_a, {})
    um_b = meta.get("unit_meta", {}).get(uid_b, {})

    themes_a = set(um_a.get("themes", []))
    themes_b = set(um_b.get("themes", []))

    sim = cosine_similarity(embeddings[uid_a], embeddings[uid_b])

    card = {
        "index": idx,
        "score": round(score, 2),
        "similarity": round(sim, 4),
        "unit_a": {
            "id": uid_a,
            "title": um_a.get("title", ""),
            "type": um_a.get("type", ""),
            "tone": um_a.get("emotional_tone", ""),
            "source": um_a.get("source_article_title", ""),
            "themes": list(themes_a),
        },
        "unit_b": {
            "id": uid_b,
            "title": um_b.get("title", ""),
            "type": um_b.get("type", ""),
            "tone": um_b.get("emotional_tone", ""),
            "source": um_b.get("source_article_title", ""),
            "themes": list(themes_b),
        },
        "domain_a": "、".join(list(themes_a)[:3]),
        "domain_b": "、".join(list(themes_b)[:3]),
    }
    return card


def print_cards(cards, meta, embeddings):
    """打印碰撞卡片。"""
    print(f"\n{'='*60}")
    print(f"语义碰撞卡片（共 {len(cards)} 个）")
    print(f"{'='*60}\n")

    for card in cards:
        idx = card["index"]
        a = card["unit_a"]
        b = card["unit_b"]
        print(f"## 碰撞 #{idx}  [分数: {card['score']}  "
              f"语义相似: {card['similarity']}]")
        print()
        print(f"  单元 A: [{a['id']}] {a['title']}")
        print(f"    来源: {a['source']}")
        print(f"    类型: {a['type']}  |  情绪: {a['tone']}")
        print(f"    领域: {card['domain_a']}")
        print()
        print(f"  单元 B: [{b['id']}] {b['title']}")
        print(f"    来源: {b['source']}")
        print(f"    类型: {b['type']}  |  情绪: {b['tone']}")
        print(f"    领域: {card['domain_b']}")
        print()
        print(f"  碰撞点: {card['domain_a']} × {card['domain_b']}")
        print(f"  → 待分析：这两个单元放在一起能产生什么新想法？")
        print()
        print(f"  {'—'*50}")
        print()


def main():
    parser = argparse.ArgumentParser(
        description="语义碰撞引擎：发现跨域内容关联")
    parser.add_argument("--top", type=int, default=20, help="返回数量")
    parser.add_argument("--anchor", type=str, help="以特定单元为锚点")
    parser.add_argument("--seed", type=int, help="随机种子（可复现）")
    parser.add_argument("--json", action="store_true", help="JSON 输出")

    args = parser.parse_args()
    embeddings, meta = load_data()

    print(f"单元总数: {len(embeddings)}")

    cards_raw = find_collisions(
        embeddings, meta,
        top_k=args.top,
        anchor_id=args.anchor,
        seed=args.seed,
    )

    cards = [
        format_card(i + 1, uid_a, uid_b, score, meta, embeddings)
        for i, (uid_a, uid_b, score) in enumerate(cards_raw)
    ]

    if args.json:
        print(json.dumps(cards, ensure_ascii=False, indent=2))
    else:
        print_cards(cards, meta, embeddings)


if __name__ == "__main__":
    main()
