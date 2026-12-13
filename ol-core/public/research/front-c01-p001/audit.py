"""Replicate the published-edition comparison, Python 3.10+, standard library.
python3 audit.py /path/to/jungto-studies > notes.csv
Input: https://github.com/biwoom/jungto-studies/tree/680f3a8f2e37daefb58dfdf65ae6c953fdb4a197
CSV goes to stdout, counts to stderr. Missing data or failed integrity checks stop execution.
"""
import csv
import json
from itertools import combinations
import sys
from collections import Counter
from hashlib import sha256
from pathlib import Path


def require(condition, label):
    if not condition:
        raise ValueError(label)


def project(x, y, start, end, diagonal_first):
    """Map [start, end) via a unit-cost minimum edit path. O(len(x) * len(y))."""
    n, m = len(x), len(y)
    dist = [list(range(m + 1))]
    for i in range(1, n + 1):
        row = [i]
        prev = dist[-1]
        for j in range(1, m + 1):
            row.append(min(prev[j-1] + (x[i-1] != y[j-1]), prev[j] + 1, row[-1] + 1))
        dist.append(row)
    i, j = n, m
    left, right = [], []
    while True:
        if i == start:
            left.append(j)
        if i == end:
            right.append(j)
        if not (i or j):
            break
        diagonal = i and j and dist[i][j] == dist[i-1][j-1] + (x[i-1] != y[j-1])
        if diagonal and diagonal_first:
            i, j = i-1, j-1
        elif i and dist[i][j] == dist[i-1][j] + 1:
            i -= 1
        elif j and dist[i][j] == dist[i][j-1] + 1:
            j -= 1
        else:
            require(diagonal, "invalid traceback")
            i, j = i-1, j-1
    return (max(left), min(right)) if max(left) < min(right) else None


def indexed(path):
    result = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        require(row["id"] not in result, path)
        result[row["id"]] = row
    return result


def main(root):
    receipt = (root / "releases/FRONT-C01-p001.json").read_bytes()
    require(sha256(receipt).hexdigest() == "60a45b2227fcd19ab6460fa30656c3c2bb9ddd1bde39c426ea6ec09b4d78dac9", "receipt")
    files = json.loads(receipt)["files"]
    data = {k: v for k, v in files.items() if k.startswith("data/")}
    require(len(data) == 153, "file count")
    for name, digest in data.items():
        require(sha256((root / name).read_bytes()).hexdigest() == digest, name)
    results, totals = [], Counter()
    for unit in json.loads(receipt)["units"]:
        u = root / "data/FRONT" / unit
        src = indexed(u / "source/B-001/p001/segments.jsonl")
        editions = [u / "cycles/C01" / d / "p001" for d in ("D1", "D2")]
        for edition in editions:
            missing = json.loads((edition / "checks.json").read_text(encoding="utf-8"))["missing"]
            for name in ("runs.jsonl", "reviews.jsonl", "decisions.jsonl"):
                require(missing[name] == "미생성 또는 해당 없음", edition / name)
                require((edition / name).read_bytes() == b"", edition / name)
        a, b = [indexed(d / "translation.jsonl") for d in editions]
        c, e = [indexed(d / "notes.jsonl") for d in editions]
        require(src.keys() == a.keys() == b.keys(), unit)
        for tx, notes in [(a, c), (b, e)]:
            for row in tx.values():
                require(sha256(row["ko"].encode()).hexdigest() == row["sha256"], row["id"])
            for note in notes.values():
                for point in note["points"]:
                    row = tx[point["segment"]]
                    s, t = point["start"], point["end"]
                    require(row["sha256"] == point["text_sha256"], note["id"])
                    require(0 <= s < t <= len(row["ko"]) and row["ko"][s:t] == point["anchor"], note["id"])
        require(c.keys() == {k for k in e if e[k]["kind"] == "원서주"}, unit)
        changed = {k for k in a if a[k]["ko"] != b[k]["ko"]}
        clean = lambda t: "".join(filter(str.isalnum, t))
        lexical = sum(clean(a[k]["ko"]) != clean(b[k]["ko"]) for k in a)
        stats = Counter(rows=len(src), changed=len(changed), clean=lexical, D1=len(c), D2=len(e))
        stats.update(n["kind"] for n in e.values())
        totals.update(stats)
        print(unit, dict(stats), file=sys.stderr)
        for k in sorted(c):
            require(c[k]["kind"] == "원서주" and len(c[k]["points"]) == len(e[k]["points"]) == 1, k)
            p, q = c[k]["points"][0], e[k]["points"][0]
            parent = p["segment"]
            require(parent == q["segment"] == src[k]["parent"], k)
            require(c[k]["body"] == a[k]["ko"] and e[k]["body"] == b[k]["ko"], k)
            x, y = a[parent]["ko"], b[parent]["ko"]
            s, t = p["start"], p["end"]
            z = p["anchor"]
            hits = [j for j in range(len(y)) if y.startswith(z, j)]
            pred = dict(A=(s, t) if t <= len(y) else None,
                        B=(hits[0], hits[0]+len(z)) if len(hits) == 1 else None,
                        C=project(x, y, s, t, True), C2=project(x, y, s, t, False))
            target = (q["start"], q["end"])
            row = dict(note=k, parent=parent, D1_start=s, D1_end=t, D2_start=target[0], D2_end=target[1],
                       occurrences=len(hits), body_changed=int(k in changed), anchor_changed=int(z != q["anchor"]))
            for name, candidate in pred.items():
                row[name+"_start"], row[name+"_end"] = candidate or ("", "")
                row[name+"_exact"] = int(candidate == target)
            results.append(row)
    print("total", dict(totals), file=sys.stderr)
    print("matches", Counter(r["occurrences"] for r in results), file=sys.stderr)
    for subset in [results, [r for r in results if r["parent"] != "FRONT-02-038"]]:
        print("notes", len(subset), "parents", len({r["parent"] for r in subset}),
              "changed body / anchor", sum(r["body_changed"] for r in subset),
              sum(r["anchor_changed"] for r in subset), file=sys.stderr)
        for name in ["A", "B", "C", "C2"]:
            print(name, "proposed / exact / start / end", sum(r[name+"_start"] != "" for r in subset),
                  sum(r[name+"_exact"] for r in subset),
                  sum(r[name+"_start"] == r["D2_start"] for r in subset),
                  sum(r[name+"_end"] == r["D2_end"] for r in subset), file=sys.stderr)
    same = [r for r in results if (r["C_start"], r["C_end"]) == (r["C2_start"], r["C2_end"])]
    print("C/C2 agreement, exact on agreement", len(same), sum(r["C_exact"] for r in same), file=sys.stderr)
    pairs = [(r, t) for r, t in combinations(results, 2) if r["parent"] == t["parent"]]
    inversions = [(r["note"], t["note"]) for r, t in pairs
                  if (r["D1_start"] - t["D1_start"]) * (r["D2_start"] - t["D2_start"]) < 0]
    print("within-parent pairs", len(pairs), "inversions", inversions, file=sys.stderr)
    out = csv.DictWriter(sys.stdout, fieldnames=list(results[0]), lineterminator="\n")
    out.writeheader()
    out.writerows(results)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
