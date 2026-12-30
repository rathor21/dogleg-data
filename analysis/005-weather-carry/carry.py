"""Per-club carry on a standard day and today, release 005.

    club_table(player, temp_f, elev_ft, rh=0.5, station_pa=None,
               altimeter_inhg=None, club_speeds=None) -> list of dicts

Each club flies its 004 preset delivery (presets.preset, launch.deliver, the
same call presets.fly makes) through two airs: air.STANDARD_DAY and
air.conditions(...). Weather changes the air, not the swing, so the launch is
the same in both. club_speeds maps a club id to a club speed in mph
(presets.scale_speed). The JS port is site/weather-carry/carry.js.
"""

from functools import lru_cache

import air
import flight
import launch
import presets


def preset_launch(club, player, club_speed=None):
    """Launch conditions for a club's preset delivery, as presets.fly computes them."""
    p = presets.preset(club, player)
    if club_speed is not None:
        p = presets.scale_speed(p, club_speed)
    return launch.deliver(p["club_speed"], p["attack"], p["path"], p["face"], p["dyn_loft"], p["club"],
                          spin_trim=p["spin_trim"])


def fly(ln, air_today):
    return flight.simulate(ln.ball_speed_mph, ln.launch_deg, ln.launch_dir_deg, ln.spin_rpm, ln.spin_axis_deg,
                           air=air_today)


@lru_cache(maxsize=4096)  # every table flies the standard day again, and export.py asks for each table once per club
def _carry_yd(ln, air_today):
    return fly(ln, air_today).carry_yd


def club_table(player, temp_f, elev_ft, rh=0.5, station_pa=None, altimeter_inhg=None, club_speeds=None):
    today = air.conditions(temp_f, elev_ft, rh=rh, station_pa=station_pa, altimeter_inhg=altimeter_inhg)
    speeds = club_speeds or {}
    unknown = sorted(set(speeds) - set(presets.CLUBS))
    if unknown:
        raise ValueError(f"club_speeds has unknown clubs {unknown}")
    rows = []
    for club in presets.CLUBS:
        ln = preset_launch(club, player, speeds.get(club))
        std = _carry_yd(ln, air.STANDARD_DAY)
        now = _carry_yd(ln, today)
        change = now - std
        rows.append(dict(club=club, standard_yd=std, today_yd=now, change_yd=change, change_pct=100.0 * change / std))
    return rows
