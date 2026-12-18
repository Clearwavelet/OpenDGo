"""Reuse surveyed window labels. Never treat a neighbourhood vote as a binding."""

import re
from collections import Counter, defaultdict
from zlib import crc32

# Order matches Windows.ts. The second character is a sash/curtain hint.
RULES = [
    ("b", "阳台|バルコニー"),
    ("l", "格子|格栅|木格|格扇|格窗|格子戸"),
    ("v", "竖长|窄长|竖窄|縦長"),
    ("s", "小窗|高窗|小窓"),
    ("w", "宽窗|大窗|成排|横长|条形|落地|大开口|连续窗"),
    ("p", "推拉|双扇|对开|引き違い"),
]
HINTS = [
    ("d", "深框|黑框|深色框|黑色窗框"),
    ("f", "白框|白色窗框|白色边框"),
    ("r", "百叶|雨户|雨戸"),
    ("c", "窗帘|カーテン"),
]


def classify(text, rules):
    return next((code for code, pattern in rules if re.search(pattern, text or "")), "")


def assign_windows(ids, homes, buildings, bindings, frames, pos, profiles):
    local = defaultdict(Counter)
    seen = set()
    for frame in frames:
        if frame.get("camera_m_est") is None:
            continue
        block = int(pos(frame["camera_m_est"]) // 250)
        for obs in frame.get("buildings", []):
            key = obs.get("id")
            kind = classify(obs.get("windows"), RULES)
            if key and kind and key not in seen:
                local[block][kind] += 1
                seen.add(key)
    uses = {b["id"]: b.get("usage") or "" for b in buildings}
    result = []
    for i, (key, home) in enumerate(zip(ids, homes, strict=True)):
        m, height = home[:2]
        labels = [
            o["appearance"].get("windows") or ""
            for o in bindings.get(key, {}).get("observations", [])
        ]
        votes = Counter(k for label in labels if (k := classify(label, RULES)))
        hint = classify(" ".join(labels), HINTS) or "-"
        if votes:
            kind = votes.most_common(1)[0][0].upper()
        elif i in profiles:
            kind = {"small": "s", "wide": "w", "balcony": "b", "lattice": "l"}.get(
                profiles[i][0], "p"
            )
        else:
            use = uses[key]
            if re.search("共同住宅", use):
                weights = [10, 0, 1, 1, 3, 6]
            elif height > 12 or re.search("商業|文教", use):
                weights = [1, 0, 2, 1, 11, 4]
            elif re.search("工場|倉庫", use):
                weights = [0, 0, 1, 9, 4, 1]
            else:
                weights = [2, 2, 2, 3, 2, 11]
            weights = [
                w * (1 + min(3, local[int(m // 250)][k]) * 0.2)
                for w, (k, _) in zip(weights, RULES)
            ]
            pick = crc32(("window:" + key).encode()) / 2**32 * sum(weights)
            for weight, (kind, _) in zip(weights, RULES):
                pick -= weight
                if pick < 0:
                    break
        result.append(kind + hint)
    print(
        "window types",
        Counter(s[0].lower() for s in result),
        "direct",
        sum(s[0].isupper() for s in result),
        "local votes",
        len(seen),
    )
    return "".join(result)
