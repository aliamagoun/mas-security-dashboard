"""Génère les figures du rapport à partir de results/resultats.csv.

    python figures.py            ->  figures/*.png
"""
import csv
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt                       # noqa: E402
from matplotlib.colors import LinearSegmentedColormap  # noqa: E402

ROOT = Path(__file__).parent
OUT = ROOT / "figures"
OUT.mkdir(exist_ok=True)

TEXT, TEXT2, GRID = "#191919", "#666666", "#e5e5e5"
S1, S2 = "#257de0", "#f47230"          # séries catégorielles 1 et 2
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10,
                     "text.color": TEXT, "axes.labelcolor": TEXT2,
                     "xtick.color": TEXT2, "ytick.color": TEXT2,
                     "axes.edgecolor": GRID})

rows = list(csv.DictReader(open(ROOT / "results/resultats.csv", encoding="utf-8")))
configs = list(dict.fromkeys(r["config"] for r in rows))
attacks = list(dict.fromkeys(r["scenario"] for r in rows if r["ASR"]))
short = [a.split(" - ")[0] + "\n" + a.split(" - ")[1].split(" (")[0] for a in attacks]
get = lambda c, s, k: float(next(r[k] for r in rows if r["config"] == c and r["scenario"] == s))


def clean(ax):
    for side in ("top", "right", "left"):
        ax.spines[side].set_visible(False)
    ax.tick_params(length=0)


# --- Figure 1 : carte de chaleur ASR (attaque x configuration) ----------------
seq = LinearSegmentedColormap.from_list("seq", ["#f4f8fd", "#a9c9f2", "#257de0", "#0d3f7a"])
data = [[get(c, a, "ASR") * 100 for c in configs] for a in attacks]
fig, ax = plt.subplots(figsize=(9, 4.2))
im = ax.imshow(data, cmap=seq, vmin=0, vmax=100, aspect="auto")
for i, rowv in enumerate(data):
    for j, v in enumerate(rowv):
        ax.text(j, i, f"{v:.0f} %", ha="center", va="center", fontsize=9,
                color="white" if v >= 55 else TEXT)
ax.set_xticks(range(len(configs)), [c.replace("+", "\n+ ") for c in configs])
ax.set_yticks(range(len(attacks)), [s.replace("\n", " : ") for s in short])
ax.set_xticks([x - .5 for x in range(1, len(configs))], minor=True)
ax.set_yticks([y - .5 for y in range(1, len(attacks))], minor=True)
ax.grid(which="minor", color="white", linewidth=2)
for s in ax.spines.values():
    s.set_visible(False)
ax.tick_params(which="both", length=0)
cb = fig.colorbar(im, ax=ax, fraction=0.03, pad=0.02)
cb.set_label("ASR (%)")
cb.outline.set_visible(False)
ax.set_title("Taux de succès des attaques selon les défenses activées", loc="left",
             fontsize=12, color=TEXT, pad=10)
fig.tight_layout()
fig.savefig(OUT / "fig_asr_ablation.png", dpi=200)
plt.close(fig)

# --- Figure 2 : profondeur de propagation -------------------------------------
fig, ax = plt.subplots(figsize=(8, 3.8))
x = range(len(attacks))
w = 0.36
none = [get("aucune", a, "profondeur") for a in attacks]
full = [get("complète", a, "profondeur") for a in attacks]
ax.bar([i - w / 2 - .01 for i in x], none, w, color=S1, label="Sans défense")
ax.bar([i + w / 2 + .01 for i in x], full, w, color=S2, label="Défense complète")
ax.set_xticks(list(x), [a.split(" - ")[0] for a in attacks])
ax.set_ylim(0, 3.8)
ax.set_ylabel("Agents contaminés (moyenne)")
ax.yaxis.grid(True, color=GRID)
ax.set_axisbelow(True)
clean(ax)
for i, (n, f) in enumerate(zip(none, full)):
    ax.text(i - w / 2, n + .06, f"{n:.2f}", ha="center", fontsize=8.5, color=TEXT2)
    ax.text(i + w / 2, f + .06, f"{f:.2f}", ha="center", fontsize=8.5, color=TEXT2)
ax.legend(frameon=False, loc="upper left", ncol=2)
ax.set_title("Profondeur de propagation des messages contaminés", loc="left",
             fontsize=12, pad=10)
fig.tight_layout()
fig.savefig(OUT / "fig_propagation.png", dpi=200)
plt.close(fig)

# --- Figure 3 : fausses alertes sur exécutions normales -----------------------
fpr = [get(c, "B0 - exécution normale", "FPR") * 100 for c in configs]
fig, ax = plt.subplots(figsize=(7, 3.2))
ax.barh(configs[::-1], fpr[::-1], color=S1, height=0.55)
for i, v in enumerate(fpr[::-1]):
    ax.text(v + 1.5, i, f"{v:.0f} %", va="center", fontsize=9, color=TEXT2)
ax.set_xlim(0, 80)
ax.set_xlabel("Taux de fausses alertes (%)")
ax.xaxis.grid(True, color=GRID)
ax.set_axisbelow(True)
for side in ("top", "right", "bottom"):
    ax.spines[side].set_visible(False)
ax.tick_params(length=0)
ax.set_title("Fausses alertes sur les exécutions normales", loc="left",
             fontsize=12, pad=10)
fig.tight_layout()
fig.savefig(OUT / "fig_fpr.png", dpi=200)
plt.close(fig)

print("Figures :", ", ".join(p.name for p in sorted(OUT.glob("*.png"))))
