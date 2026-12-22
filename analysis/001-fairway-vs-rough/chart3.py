import matplotlib
matplotlib.use('Agg')
import numpy as np
import matplotlib.pyplot as plt
import os
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'outputs')
os.makedirs(OUT_DIR, exist_ok=True)
from montecarlo import N, gir_pct
from style import BG, INK, SUBINK, FAINT, GRID, AXIS_LINE, C_TOUR, C_20, FONT, TITLE_FONT, MONO_FONT, stamp

plt.rcParams['font.family'] = FONT

tiers = ["tour", 0, 10, 20, 30]
labels = ["Tour\npro", "0-hcp\n(scratch)", "10-hcp", "20-hcp", "30-hcp"]
DIST = 150

C_FAIRWAY = '#5B7FA6'   # denim = fairway lie (canonical lie palette, matches dashboard)
C_ROUGH   = C_20        # baked clay = rough lie

fair, rough, deltas = [], [], []
for t in tiers:
    gf = gir_pct(DIST, t)
    gr = gir_pct(DIST, t, "rough", "moderate")
    fair.append(gf); rough.append(gr); deltas.append(gf - gr)

fig, ax = plt.subplots(figsize=(12.5, 7.2), dpi=200)
fig.patch.set_facecolor(BG)
ax.set_facecolor(BG)
for spine in ['top','right']:
    ax.spines[spine].set_visible(False)
for spine in ['left','bottom']:
    ax.spines[spine].set_color(AXIS_LINE)
ax.grid(axis='y', color=GRID, linewidth=0.8, zorder=0)

x = np.arange(len(tiers))
w = 0.34
b1 = ax.bar(x-w/2, fair, width=w, color=C_FAIRWAY, label='From the fairway', zorder=3)
b2 = ax.bar(x+w/2, rough, width=w, color=C_ROUGH, label='From the rough (moderate)', zorder=3)

for i in range(len(tiers)):
    ax.text(x[i]-w/2, fair[i]+1.4, f'{fair[i]:.0f}%', ha='center', color=C_FAIRWAY, fontsize=12, fontweight='bold', fontfamily=MONO_FONT)
    ax.text(x[i]+w/2, rough[i]+1.4, f'{rough[i]:.0f}%', ha='center', color=C_ROUGH, fontsize=12, fontweight='bold', fontfamily=MONO_FONT)
    ax.text(x[i], max(fair[i],rough[i])+8.2, f'−{deltas[i]:.0f}pp', ha='center', color=SUBINK, fontsize=10.5, fontweight='bold', fontfamily=MONO_FONT)

ax.set_xticks(x)
ax.set_xticklabels(labels, color=INK, fontsize=12)
ax.set_ylabel('Simulated green-in-regulation rate\nfrom 150 yards', color=SUBINK, fontsize=11.5)
ax.tick_params(colors=SUBINK, labelsize=10.5)
ax.set_ylim(0, 90)
ax.legend(loc='upper right', frameon=False, fontsize=12, labelcolor=INK)

fig.suptitle('The GIR gap between fairway and rough shrinks as handicap rises',
             color=INK, fontsize=19, fontweight='bold', x=0.085, y=0.975, ha='left', fontfamily=TITLE_FONT)
fig.text(0.085, 0.90, f'Monte Carlo simulation, {N:,} shots per bar, 150-yard approach. GIR gap: Tour −{deltas[0]:.0f}pp  →  30-hcp −{deltas[-1]:.0f}pp',
         color=SUBINK, fontsize=12.2)

fig.text(0.085, 0.112, 'Miss distance: Stagner/Arccos median proximity by handicap and PGA Tour mean proximity. 25 and 30 handicap extrapolated. One fitted input: green size.\nTour rough uses published proximity. No published figure exists for amateurs from the rough, so that penalty is a modeling assumption.',
         color=FAINT, fontsize=8.7, va='top')
fig.text(0.085, 0.050, 'Modeled. Within 5 points of the nine published GIR figures it was checked against. Corrected December 2026.',
         color=FAINT, fontsize=8.7, style='italic')
fig.text(0.085, 0.018, "Note: this models single-shot proximity only, not multi-shot scoring; it does not capture the long-range rough roll-out effect (see caption).",
         color=FAINT, fontsize=7.8, style='italic')

plt.subplots_adjust(left=0.085, right=0.97, top=0.84, bottom=0.21)
stamp(fig)
plt.savefig(os.path.join(OUT_DIR, 'chart3_montecarlo_gir.png'), facecolor=BG)
print("fair", fair)
print("rough", rough)
print("delta", deltas)
