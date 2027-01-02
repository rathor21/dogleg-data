#!/usr/bin/env node
// Usage gate for the Dogleg Data agent org.
//
//   node scripts/org/usage.mjs [--lane work|design|protect] [--event-file <path>]
//
// Reads the plan's rate-limit event from a tiny headless call, applies the
// caps from "Budget rules and kill switch" (issue 52), prints one JSON line,
// and exits 0 when work may start, 3 when the caps say stop, 2 on a failed read.
//
// Caps: both the 5-hour and 7-day windows under 0.60. In the 6 hours before
// the 7-day reset, both rise to 0.90 (the sweep). The "protect" lane (the
// evaluator's live checks and reverts) may run up to 0.90 at any time.
// The "design" lane (the game director) stops at 0.50, so a plan never uses up
// the room to build it. It rises with the sweep like the others.
// Paid overage in use is always a stop.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const WORK_CAP = 0.6;
export const DESIGN_CAP = 0.5;
export const SWEEP_CAP = 0.9;
export const SWEEP_HOURS = 6;

// Finds the last rate_limit_event in stream-json output.
export function parseEvent(streamText) {
  let found = null;
  for (const line of String(streamText).split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) continue;
    try {
      const message = JSON.parse(trimmed);
      if (message.type === "rate_limit_event" && message.rate_limit_info) found = message.rate_limit_info;
    } catch {
      // Not JSON; skip.
    }
  }
  return found;
}

// Utilization arrives as a fraction (0.11). Values above 1.5 read as percent.
function fraction(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  return number > 1.5 ? number / 100 : number;
}

export function decide(info, { now = Date.now(), lane = "work" } = {}) {
  if (!info) return { ok: false, reason: "no rate_limit_event in the output", code: 2 };
  const windows = info.unifiedWindows ?? {};
  const fiveHour = fraction(windows.five_hour?.utilization ?? (info.rateLimitType === "five_hour" ? info.utilization : undefined));
  const sevenDay = fraction(windows.seven_day?.utilization ?? (info.rateLimitType === "seven_day" ? info.utilization : undefined));
  const weeklyReset = Number(windows.seven_day?.resetsAt ?? 0) * 1000;
  const hoursToWeeklyReset = weeklyReset ? (weeklyReset - now) / 3_600_000 : null;
  const sweep = hoursToWeeklyReset !== null && hoursToWeeklyReset >= 0 && hoursToWeeklyReset <= SWEEP_HOURS;
  const cap = lane === "protect" || sweep ? SWEEP_CAP : lane === "design" ? DESIGN_CAP : WORK_CAP;

  const reading = {
    five_hour: fiveHour,
    seven_day: sevenDay,
    five_hour_resets_at: windows.five_hour?.resetsAt ?? null,
    seven_day_resets_at: windows.seven_day?.resetsAt ?? null,
    overage_in_use: Boolean(info.isUsingOverage),
    status: info.status ?? null,
    lane,
    sweep,
    cap,
  };

  if (reading.overage_in_use) return { ok: false, code: 3, reason: "paid overage in use", overage: true, ...reading };
  if (info.status === "rejected") return { ok: false, code: 3, reason: "plan limit reached", ...reading };
  if (fiveHour === null || sevenDay === null) {
    return { ok: false, code: 2, reason: "a window is missing from the event", ...reading };
  }
  if (fiveHour >= cap) return { ok: false, code: 3, reason: `5-hour window at ${fiveHour} is at or over ${cap}`, ...reading };
  if (sevenDay >= cap) return { ok: false, code: 3, reason: `7-day window at ${sevenDay} is at or over ${cap}`, ...reading };
  return { ok: true, code: 0, reason: "under the caps", ...reading };
}

function probe() {
  const run = spawnSync(
    "claude",
    ["-p", "reply with the word ok", "--model", "haiku", "--output-format", "stream-json", "--verbose", "--no-session-persistence"],
    { encoding: "utf8", timeout: 120_000 },
  );
  return `${run.stdout ?? ""}\n${run.stderr ?? ""}`;
}

function main(argv) {
  const lane = argv.includes("--lane") ? argv[argv.indexOf("--lane") + 1] : "work";
  const eventFile = argv.includes("--event-file") ? argv[argv.indexOf("--event-file") + 1] : null;
  const text = eventFile ? readFileSync(eventFile, "utf8") : probe();
  const result = decide(parseEvent(text), { lane });
  console.log(JSON.stringify({ at: new Date().toISOString(), ...result }));
  process.exit(result.code);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
