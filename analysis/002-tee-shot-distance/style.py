# Shared chart style for Dogleg Data. Colors and rules follow .impeccable.md
# ("Colors for data") and Dogleg_Data_Brand_Spec.md, section 7.
#
# Written for release 002 (Tee Shot Distance). A new release copies the
# import and sets its own BADGE_TEXT and SOURCE_LINE.
#   - White background, thin light grid.
#   - Series colors: the reader or the answer is red, Tour is ink, 10 handicap
#     is green, 20 is blue, 30 is pink with a dashed line.
#   - Fonts: League Gothic for titles and big numbers, Libre Franklin for the
#     rest. If they are not installed, charts use DejaVu Sans.
#   - Label lines at their ends. The in-between tiers sit close in color.
import os
import matplotlib.font_manager as fm

# ---- Palette ----
BG        = '#FFFFFF'
PANEL_BG  = '#FFFFFF'
INK       = '#141414'      # primary text
SUBINK    = '#4C554F'      # secondary text / axis labels
FAINT     = '#5D665F'      # source lines
GRID      = '#E3E8E4'
AXIS_LINE = '#CFD6D1'

GREEN      = '#0C5239'     # scoreboard green: badge strip
DARK_GREEN = '#073A28'
PINK       = '#F6B3C6'     # the dot in the mark
FAIRWAY    = '#3F9C66'
ROUGH      = '#DCEFD2'

# Series colors. READER marks the reader's own line or the answer.
READER = '#C8141E'
C_TOUR = '#141414'
C_10   = '#23804F'
C_20   = '#1F6FB8'
C_30   = '#D0669A'   # draw dashed

# Two things compared, such as club A and club B.
PAIR = (READER, C_20)

# Amounts, light to dark, one color.
AMOUNT = (ROUGH, FAIRWAY, GREEN)

# Seven handicap tiers. 10, 20 and 30 keep their fixed colors and the others
# sit between their neighbors. 002 has no tour tier (see data.TIERS).
TIER_COLORS = {
    0:  DARK_GREEN,
    5:  '#155D3C',
    10: C_10,
    15: '#217884',
    20: C_20,
    25: '#786BA9',
    30: C_30,
}

# ---- Brand text ----
BADGE_TEXT  = 'DOGLEG DATA · 002 · TEE SHOT DISTANCE'
SOURCE_LINE = 'Source: Shot Scope · Stagner/Arccos · Broadie · modeled values labeled'

# ---- Fonts ----
# Installed fonts are found on their own. Font files in DOGLEG_FONTS (a folder)
# are added too. Nothing downloads.
_FALLBACK = 'DejaVu Sans'
_FONT_DIR = os.environ.get('DOGLEG_FONTS', '')
if os.path.isdir(_FONT_DIR):
    for _f in sorted(os.listdir(_FONT_DIR)):
        if _f.lower().endswith(('.ttf', '.otf')):
            try:
                fm.fontManager.addfont(os.path.join(_FONT_DIR, _f))
            except Exception:
                pass

_available = {f.name for f in fm.fontManager.ttflist}
# Lists give matplotlib (>=3.7) per-glyph fallback for symbols a font lacks
# (arrows, almost-equal, etc.).
FONT       = ['Libre Franklin', _FALLBACK] if 'Libre Franklin' in _available else _FALLBACK
TITLE_FONT = ['League Gothic', _FALLBACK] if 'League Gothic' in _available else _FALLBACK


def stamp(fig):
    """Draw the Dogleg Data brand badge in the bottom-right corner of a figure.

    A rounded green strip containing a small white dogleg mark (a vertical
    stroke bending 90 degrees right, ending in a pink dot) and the release
    badge text (BADGE_TEXT). Placed in figure fraction so it never overlaps
    axes content.
    """
    from matplotlib.patches import FancyBboxPatch
    from matplotlib.lines import Line2D

    W, H = 0.34, 0.045
    x0, y0 = 1.0 - W - 0.012, 0.008
    ax = fig.add_axes([x0, y0, W, H], zorder=50)
    ax.axis('off')
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)

    # rounded green strip
    ax.add_patch(FancyBboxPatch((0.01, 0.06), 0.98, 0.88,
                                boxstyle='round,pad=0.02,rounding_size=0.06',
                                mutation_aspect=W / H,
                                facecolor=GREEN, edgecolor='none',
                                transform=ax.transAxes, clip_on=False))

    # dogleg mark: vertical stroke bending 90 degrees right, pink dot at end
    ax.add_line(Line2D([0.05, 0.05, 0.085], [0.24, 0.68, 0.68],
                       color=BG, linewidth=2.2, solid_capstyle='round',
                       solid_joinstyle='round', transform=ax.transAxes,
                       clip_on=False, zorder=51))
    ax.scatter([0.098], [0.68], s=12, color=PINK, transform=ax.transAxes,
               clip_on=False, zorder=52)

    ax.text(0.15, 0.47, BADGE_TEXT, color=BG, fontsize=8.2,
            family=TITLE_FONT, va='center', ha='left',
            transform=ax.transAxes, zorder=52)
    return ax
