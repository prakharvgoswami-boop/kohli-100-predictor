#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const STATS_PATH = path.resolve(__dirname, "..", "data", "kohli-stats.json");
const API_BASE = "https://api.cricapi.com/v1";

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const trimmed = token.slice(2);
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      args[trimmed.slice(0, eqIdx)] = trimmed.slice(eqIdx + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      args[trimmed] = argv[++i];
    } else {
      args[trimmed] = true;
    }
  }
  return args;
}

function slugify(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isKohliName(name) {
  const normalized = String(name || "").trim().toLowerCase();
  return normalized === "virat kohli" || normalized === "v kohli";
}

function extractMatchDate(rawDate) {
  if (!rawDate) return new Date().toISOString().slice(0, 10);
  return String(rawDate).slice(0, 10);
}

function getUpcomingDate(entry) {
  if (typeof entry === "string") {
    return entry.split("|")[0].trim();
  }
  return String(entry?.date || "").trim();
}

/**
 * Shared update logic used by both API sync and --manual CLI overrides.
 * Returns true if stats was modified, false if matchId was already processed.
 */
function applyKohliInning(stats, { id, date, match, venue, runs, balls }) {
  if (!Array.isArray(stats.processedMatches)) {
    stats.processedMatches = [];
  }
  if (!Array.isArray(stats.recentLog)) {
    stats.recentLog = [];
  }
  if (!Array.isArray(stats.upcomingMatches)) {
    stats.upcomingMatches = [];
  }

  if (stats.processedMatches.includes(id)) {
    console.log(`Match ${id} already processed; skipping.`);
    return false;
  }

  const parsedRuns = Number.parseInt(runs, 10);
  const parsedBalls = Number.parseInt(balls, 10);
  if (!Number.isFinite(parsedRuns) || parsedRuns < 0) {
    throw new Error(`Invalid runs value: ${runs}`);
  }
  const safeBalls = Number.isFinite(parsedBalls) && parsedBalls >= 0 ? parsedBalls : 0;
  const matchDate = extractMatchDate(date);
  const isCentury = parsedRuns >= 100;

  stats.processedMatches.push(id);
  stats.defaultRemainingInnings = Math.max(0, (Number(stats.defaultRemainingInnings) || 0) - 1);

  if (isCentury) {
    stats.internationalCenturies = (Number(stats.internationalCenturies) || 0) + 1;
    stats.odiCenturies = (Number(stats.odiCenturies) || 0) + 1;
  }

  stats.recentLog.unshift({
    date: matchDate,
    match: match || "India ODI",
    venue: venue || "TBD",
    runs: parsedRuns,
    balls: safeBalls,
    isCentury,
  });

  stats.upcomingMatches = stats.upcomingMatches.filter(
    (entry) => getUpcomingDate(entry) !== matchDate
  );

  stats.lastUpdated = matchDate;
  return true;
}

function findKohliBattingInScorecard(scorecardData) {
  if (!scorecardData) return null;

  const inningsList = Array.isArray(scorecardData.scorecard)
    ? scorecardData.scorecard
    : Array.isArray(scorecardData.batting)
      ? scorecardData.batting
      : [];

  for (const inning of inningsList) {
    const rows = Array.isArray(inning?.batting)
      ? inning.batting
      : Array.isArray(inning?.scores)
        ? inning.scores.flat()
        : [];

    for (const row of rows) {
      const batsmanName =
        typeof row?.batsman === "object" && row.batsman !== null
          ? row.batsman.name
          : row?.batsman;

      if (isKohliName(batsmanName)) {
        const runs = row.r ?? row.R;
        const balls = row.b ?? row.B ?? 0;
        if (runs !== undefined && runs !== null && runs !== "") {
          return {
            runs: Number.parseInt(runs, 10),
            balls: Number.parseInt(balls, 10) || 0,
          };
        }
      }
    }
  }

  return null;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`);
  }
  const data = await res.json();
  if (data.status && data.status !== "success") {
    throw new Error(`API returned status=${data.status}: ${data.reason || "unknown error"}`);
  }
  return data;
}

function isCompletedIndiaOdi(matchObj) {
  if (!matchObj) return false;
  const type = String(matchObj.matchType || "").toLowerCase();
  const ended = matchObj.matchEnded === true;
  const teams = Array.isArray(matchObj.teams) ? matchObj.teams : [];
  const hasIndiaTeam =
    teams.some((t) => /\bindia\b/i.test(String(t)) && !/\bindia\s+[ab]\b/i.test(String(t))) ||
    /\bindia\b/i.test(String(matchObj.name || ""));
  return type === "odi" && ended && hasIndiaTeam;
}

async function runApiSync(stats, apiKey) {
  const listUrl = `${API_BASE}/currentMatches?apikey=${encodeURIComponent(apiKey)}&offset=0`;
  const listRes = await fetchJson(listUrl);
  const matches = Array.isArray(listRes.data) ? listRes.data : [];

  const candidates = matches
    .filter((m) => isCompletedIndiaOdi(m) && m.id && !stats.processedMatches.includes(m.id))
    .sort((a, b) => extractMatchDate(a.date || a.dateTimeGMT).localeCompare(extractMatchDate(b.date || b.dateTimeGMT)));

  if (candidates.length === 0) {
    console.log("No new completed India ODI matches found.");
    return false;
  }

  let modified = false;
  for (const m of candidates) {
    const scorecardUrl = `${API_BASE}/match_scorecard?apikey=${encodeURIComponent(apiKey)}&id=${encodeURIComponent(m.id)}`;
    const scRes = await fetchJson(scorecardUrl);
    const kohliInning = findKohliBattingInScorecard(scRes.data);
    if (!kohliInning) {
      console.log(`Match ${m.id} (${m.name}) has no Virat Kohli batting entry; skipping.`);
      continue;
    }

    const updated = applyKohliInning(stats, {
      id: m.id,
      date: extractMatchDate(m.date || m.dateTimeGMT),
      match: m.name || "India ODI",
      venue: m.venue || "TBD",
      runs: kohliInning.runs,
      balls: kohliInning.balls,
    });
    if (updated) {
      modified = true;
      console.log(`Logged Kohli inning for ${m.id}: ${kohliInning.runs} (${kohliInning.balls})`);
    }
  }

  return modified;
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const raw = fs.readFileSync(STATS_PATH, "utf8");
  const stats = JSON.parse(raw);

  let changed = false;

  if (args.manual) {
    if (args.runs === undefined || !args.match) {
      throw new Error("Manual mode requires --runs and --match (optional: --balls, --venue, --date).");
    }
    const date = extractMatchDate(args.date);
    const manualId = args.id || `manual-${date}-${slugify(args.match)}`;
    changed = applyKohliInning(stats, {
      id: manualId,
      date,
      match: String(args.match),
      venue: args.venue ? String(args.venue) : "TBD",
      runs: args.runs,
      balls: args.balls ?? 0,
    });
  } else {
    const apiKey = process.env.CRICKET_API_KEY;
    if (!apiKey) {
      console.log("CRICKET_API_KEY is not set; skipping API sync without modifying stats.");
      process.exit(0);
    }
    changed = await runApiSync(stats, apiKey);
  }

  if (!changed) {
    console.log("No changes to write.");
    process.exit(0);
  }

  fs.writeFileSync(STATS_PATH, `${JSON.stringify(stats, null, 2)}\n`, "utf8");
  console.log(`Updated ${STATS_PATH}`);
}

main().catch((err) => {
  console.error("Error updating Kohli stats:", err.message || err);
  process.exit(1);
});
