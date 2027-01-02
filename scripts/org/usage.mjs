#!/usr/bin/env node
// Usage gate for the Dogleg Data agent org.
//
//   node scripts/org/usage.mjs [--event-file <path>]
//
// Reads the plan's rate-limit event from a tiny headless call, prints one JSON
// line, and exits 0 when work may start, 3 when it may not, 2 on a failed read.
//
// Sunny took our own caps off on 2027-01-02, so how much of the plan is used
// stops nothing. Two things still do: the plan's own limit, and paid overage,
// which bills Sunny beyond the plan. Both clear when the plan's window resets.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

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

export function decide(info) {
  if (!info) return { ok: false, reason: "no rate_limit_event in the output", code: 2 };
  const windows = info.unifiedWindows ?? {};
  const fiveHour = fraction(windows.five_hour?.utilization ?? (info.rateLimitType === "five_hour" ? info.utilization : undefined));
  const sevenDay = fraction(windows.seven_day?.utilization ?? (info.rateLimitType === "seven_day" ? info.utilization : undefined));

  const reading = {
    five_hour: fiveHour,
    seven_day: sevenDay,
    five_hour_resets_at: windows.five_hour?.resetsAt ?? null,
    seven_day_resets_at: windows.seven_day?.resetsAt ?? null,
    overage_in_use: Boolean(info.isUsingOverage),
    status: info.status ?? null,
  };

  if (reading.overage_in_use) return { ok: false, code: 3, reason: "paid overage in use", overage: true, ...reading };
  if (info.status === "rejected") return { ok: false, code: 3, reason: "plan limit reached", ...reading };
  return { ok: true, code: 0, reason: "inside the plan", ...reading };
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
  const eventFile = argv.includes("--event-file") ? argv[argv.indexOf("--event-file") + 1] : null;
  const text = eventFile ? readFileSync(eventFile, "utf8") : probe();
  const result = decide(parseEvent(text));
  console.log(JSON.stringify({ at: new Date().toISOString(), ...result }));
  process.exit(result.code);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
