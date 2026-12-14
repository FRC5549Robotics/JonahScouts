"""Run python plot.py 2026new-metrics.csv after exporting from Rankings."""
import csv
from pathlib import Path
import sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

source = Path(sys.argv[1])
teams = {}
with source.open(encoding="utf-8-sig", newline="") as f:
    for row in csv.DictReader(f):
        if row["average"]:
            teams[int(row["team"])] = row
if not teams:
    raise SystemExit("Configure point values and score at least one report first.")
order = sorted(teams, key=lambda t: float(teams[t]["average"]))[-20:]
fig, ax = plt.subplots(figsize=(10, max(4, len(order) * .42 + 2)), layout="constrained")
for i, team in enumerate(order):
    r = teams[team]
    ax.barh(i, float(r["average"]), height=.6, color="#74b800",
            label="Mean" if not i else None)
    if r["sd"]:
        ax.errorbar(float(r["average"]), i, xerr=float(r["sd"]), capsize=4, color="#171717")
    if r["last_three"]:
        ax.scatter(float(r["last_three"]), i, color="#171717", marker="D", zorder=5)
ax.set_yticks(range(len(order)), [f"{t}  (n={teams[t]['samples']})" for t in order])
ax.set_title(f"{source.stem}  |  Estimated points", loc="left", fontweight="bold")
ax.set_xlabel("Green = mean    •    bars = ±1 SD when available    •    diamond = last three")
ax.spines[["top", "right"]].set_visible(False)
fig.savefig(source.with_suffix(".png"), dpi=180)

