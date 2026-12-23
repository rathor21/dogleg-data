# Dogleg Data brand system — shared style constants for the chart pipeline.
import os
import matplotlib.font_manager as fm

# ---- Palette ----
BG        = '#FBF7EE'      # card cream, as the published charts use
PANEL_BG  = '#FBF7EE'
INK       = '#1C1B18'      # primary text
SUBINK    = '#8A7F6E'      # secondary text / axis labels
FAINT     = '#B3A896'      # source lines / faint text
GRID      = '#E2D8C6'
AXIS_LINE = '#C9BFA9'

# Categorical palette
C_TOUR = '#1C1B18'   # ink
C_10   = '#5B7FA6'   # denim blue
C_20   = '#C05A36'   # baked clay
C_30   = '#7D362E'   # oxblood

# ---- Fonts ----
# The brand fonts live with the original 001 source. Without them the charts fall back to DejaVu.
_FONT_DIR = os.path.expanduser('~/Documents/Claude/Projects/Golf Agent/Fairway_vs_Rough_Post/source/fonts')
_HAVE_BRAND_FONTS = False
if os.path.isdir(_FONT_DIR):
    for _f in sorted(os.listdir(_FONT_DIR)):
        if _f.lower().endswith(('.ttf', '.otf')):
            try:
                fm.fontManager.addfont(os.path.join(_FONT_DIR, _f))
                _HAVE_BRAND_FONTS = True
            except Exception:
                pass

_FALLBACK = 'DejaVu Sans'
_available = {f.name for f in fm.fontManager.ttflist} if _HAVE_BRAND_FONTS else set()
# Lists give matplotlib (>=3.7) per-glyph fallback for symbols the webfont
# subsets don't cover (arrows, almost-equal, etc.).
FONT       = ['Inter', _FALLBACK] if 'Inter' in _available else _FALLBACK
TITLE_FONT = ['Fraunces', _FALLBACK] if 'Fraunces' in _available else _FALLBACK
MONO_FONT  = ['IBM Plex Mono', _FALLBACK] if 'IBM Plex Mono' in _available else _FALLBACK


def stamp(fig):
    """Draw the Dogleg Data brand badge in the bottom-right corner of a figure.

    A rounded ink strip containing a small cream dogleg mark (a vertical
    stroke bending 90 degrees right, ending in a clay dot) and the brand
    wordmark. Placed in figure fraction so it never overlaps axes content.
    """
    from matplotlib.patches import FancyBboxPatch
    from matplotlib.lines import Line2D

    W, H = 0.16, 0.045
    x0, y0 = 1.0 - W - 0.012, 0.008
    ax = fig.add_axes([x0, y0, W, H], zorder=50)
    ax.axis('off')
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)

    # rounded ink strip
    ax.add_patch(FancyBboxPatch((0.02, 0.06), 0.96, 0.88,
                                boxstyle='round,pad=0.02,rounding_size=0.12',
                                mutation_aspect=W / H,
                                facecolor=INK, edgecolor='none',
                                transform=ax.transAxes, clip_on=False))

    # dogleg mark: vertical stroke bending 90 degrees right, clay dot at end
    ax.add_line(Line2D([0.115, 0.115, 0.185], [0.24, 0.68, 0.68],
                       color=BG, linewidth=2.4, solid_capstyle='round',
                       solid_joinstyle='round', transform=ax.transAxes,
                       clip_on=False, zorder=51))
    ax.scatter([0.205], [0.68], s=14, color=C_20, transform=ax.transAxes,
               clip_on=False, zorder=52)

    ax.text(0.30, 0.47, 'Dogleg Data', color=BG, fontsize=9,
            family=TITLE_FONT, va='center', ha='left',
            transform=ax.transAxes, zorder=52)
    return ax
