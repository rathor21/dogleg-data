import matplotlib
matplotlib.use('Agg')
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.patches import Circle
import os
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'outputs')
os.makedirs(OUT_DIR, exist_ok=True)
from montecarlo import GREEN_RADIUS_YD as GREEN_R, landing_spots
from published import CHART5_DISTANCE as DIST, CHART5_TIER as TIER, chart5
from style import BG, INK, SUBINK, FAINT, C_20, FONT, TITLE_FONT, stamp

plt.rcParams['font.family'] = FONT

SEV = "moderate"
SHOWN = 260  # dots drawn. The percentages come from the full simulation, so they match chart 3.


def sample(lie):
    x, y = landing_spots(DIST, TIER, lie, SEV)
    x, y = x[:SHOWN], y[:SHOWN]
    return x, y, np.hypot(x, y) <= GREEN_R


fw_x, fw_y, fw_on = sample("fairway")
rg_x, rg_y, rg_on = sample("rough")

fig, axes = plt.subplots(1, 2, figsize=(14, 7.6), dpi=200)
fig.patch.set_facecolor(BG)

def draw_hole(ax, xs, ys, on, color, title, pct):
    ax.set_facecolor(BG)
    # rough / surrounds
    ax.add_patch(Circle((0,0), 46, facecolor='#EEE8D7', zorder=0))
    ax.add_patch(Circle((0,0), 30, facecolor='#F5F0E0', zorder=1))
    # fringe
    ax.add_patch(Circle((0,0), GREEN_R+2.3, facecolor='#E6DED0', zorder=2))
    # green
    ax.add_patch(Circle((0,0), GREEN_R, facecolor='#FDFAEE', edgecolor='#1C1B18', linewidth=1.3, zorder=3))
    # subtle mow rings
    for rr in [GREEN_R*0.4, GREEN_R*0.7]:
        ax.add_patch(Circle((0,0), rr, facecolor='none', edgecolor='#CBBFA9', linewidth=0.6, alpha=0.8, zorder=3))
    ax.scatter(xs[on], ys[on], s=34, color=color, alpha=0.85, edgecolor='white', linewidth=0.4, zorder=5, label='On the green')
    ax.scatter(xs[~on], ys[~on], s=22, color=color, alpha=0.30, edgecolor='none', zorder=4, label='Missed')

    # scale bar
    ax.plot([-40,-30], [-44,-44], color=INK, linewidth=2, zorder=7)
    ax.text(-35, -41.5, '10 yd', color=INK, fontsize=8.5, ha='center', zorder=7)

    ax.set_xlim(-48, 48); ax.set_ylim(-48, 48)
    ax.set_aspect('equal')
    ax.axis('off')
    ax.set_title(f'{title}\n{pct:.0f}% on the green  ({SHOWN} shots shown)', color=color, fontsize=13.5, fontweight='bold', pad=10, fontfamily=TITLE_FONT)

draw_hole(axes[0], fw_x, fw_y, fw_on, '#5B7FA6', f'From the FAIRWAY, {DIST} yd', chart5()['fairway'])
draw_hole(axes[1], rg_x, rg_y, rg_on, C_20, f'From the ROUGH (moderate), {DIST} yd', chart5()['rough_moderate'])

fig.suptitle('What the simulation looks like: 20-handicap, 150 yards out',
             color=INK, fontsize=19.5, fontweight='bold', x=0.06, y=0.985, ha='left', fontfamily=TITLE_FONT)
fig.text(0.06, 0.912, 'Each dot is one simulated approach shot landing spot. Pins move around the green, only the lie changes',
          color=SUBINK, fontsize=12.2)

fig.text(0.06, 0.045, 'Modeled. Miss distance from Stagner/Arccos median proximity. The green is a fitted size, not a specific real green. Corrected December 2026.',
          color=FAINT, fontsize=8.6)

plt.subplots_adjust(left=0.04, right=0.97, top=0.815, bottom=0.08, wspace=0.08)
stamp(fig)
plt.savefig(os.path.join(OUT_DIR, 'chart5_landing_pattern.png'), facecolor=BG)
print('fairway on-green %:', fw_on.mean()*100)
print('rough on-green %:', rg_on.mean()*100)
