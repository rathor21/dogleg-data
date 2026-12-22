import matplotlib
matplotlib.use('Agg')
import numpy as np
import matplotlib.pyplot as plt
import os
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'outputs')
os.makedirs(OUT_DIR, exist_ok=True)
from montecarlo import gir_pct
from style import BG, INK, SUBINK, FAINT, GRID, AXIS_LINE, C_TOUR, C_10, C_20, C_30, FONT, TITLE_FONT, MONO_FONT, stamp

plt.rcParams['font.family'] = FONT

tiers = ["tour", 10, 20, 30]
labels = ["Tour pro", "10-hcp", "20-hcp", "30-hcp"]
DIST_FAIR = 125
DIST_ROUGH = 115  # a realistic 10-yard scramble gap

C_FAIR = '#5B7FA6'   # canonical lie palette: fairway=denim, matches dashboard
C_LIGHT = '#D0906B'
C_MOD = C_20
C_DEEP = C_30

fair, light, mod, deep = [], [], [], []
for t in tiers:
    fair.append(gir_pct(DIST_FAIR, t))
    light.append(gir_pct(DIST_ROUGH, t, 'rough', 'light'))
    mod.append(gir_pct(DIST_ROUGH, t, 'rough', 'moderate'))
    deep.append(gir_pct(DIST_ROUGH, t, 'rough', 'deep'))

fig, ax = plt.subplots(figsize=(13, 7.4), dpi=200)
fig.patch.set_facecolor(BG)
ax.set_facecolor(BG)
for spine in ['top','right']:
    ax.spines[spine].set_visible(False)
for spine in ['left','bottom']:
    ax.spines[spine].set_color(AXIS_LINE)
ax.grid(axis='y', color=GRID, linewidth=0.8, zorder=0)

x = np.arange(len(tiers))
w = 0.19
bars = [
    (x - 1.5*w, fair, C_FAIR, f'Fairway, {DIST_FAIR} yd'),
    (x - 0.5*w, light, C_LIGHT, f'Rough (light), {DIST_ROUGH} yd'),
    (x + 0.5*w, mod, C_MOD, f'Rough (moderate), {DIST_ROUGH} yd'),
    (x + 1.5*w, deep, C_DEEP, f'Rough (deep), {DIST_ROUGH} yd'),
]
for xs, vals, c, lab in bars:
    ax.bar(xs, vals, width=w*0.92, color=c, label=lab, zorder=3)
    for xi, v in zip(xs, vals):
        ax.text(xi, v+1.0, f'{v:.0f}%', ha='center', color=c, fontsize=9.6, fontweight='bold', fontfamily=MONO_FONT)

ax.set_xticks(x)
ax.set_xticklabels(labels, color=INK, fontsize=12.5)
ax.set_ylabel(f'Simulated chance of hitting the green\n(fairway {DIST_FAIR}yd vs. rough {DIST_ROUGH}yd, a 10-yd gap)', color=SUBINK, fontsize=11)
ax.tick_params(colors=SUBINK, labelsize=10.5)
ax.set_ylim(0, 90)
ax.legend(loc='upper right', frameon=False, fontsize=10.3, labelcolor=INK)

fig.suptitle('Is a 10-yard-closer rough ball worth it? By handicap and rough type',
             color=INK, fontsize=18.5, fontweight='bold', x=0.075, y=0.975, ha='left', fontfamily=TITLE_FONT)
fig.text(0.075, 0.905, f'A common real scramble gap: fairway ball at {DIST_FAIR} yd vs. rough ball 10 yards closer at {DIST_ROUGH} yd',
         color=SUBINK, fontsize=12.0)

fig.text(0.075, 0.10, 'IMPORTANT: this chart measures only THIS SHOT\'s chance of finding the green. It does not include what happens after a miss:',
         color=INK, fontsize=9.2, style='italic')
fig.text(0.075, 0.078, 'a rough miss 10 yards closer is usually an easier up-and-down than a fairway miss from farther back, which the real strokes-to-hole-out',
         color=INK, fontsize=9.2, style='italic')
fig.text(0.075, 0.056, 'data (Chart 1/2) already includes. By that fuller measure, a 20-handicap needs only ~8 yards in light rough to break even, less than shown here.',
         color=INK, fontsize=9.2, style='italic')
fig.text(0.075, 0.042, 'Miss distance: Stagner/Arccos median proximity by handicap and PGA Tour mean proximity. 25 and 30 handicap extrapolated. One fitted input: green size.\nModeled. The amateur rough penalty is an assumption. Corrected December 2026.',
         color=FAINT, fontsize=8.3, va='top')

plt.subplots_adjust(left=0.075, right=0.97, top=0.84, bottom=0.24)
stamp(fig)
plt.savefig(os.path.join(OUT_DIR, 'chart4_tenyard_gap.png'), facecolor=BG)
print("fair", fair)
print("light", light)
print("mod", mod)
print("deep", deep)
