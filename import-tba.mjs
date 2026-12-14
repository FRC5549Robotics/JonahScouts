import { writeFileSync } from "node:fs";
export async function eventData(key, token, request = fetch) {
  key = key.trim().toLowerCase();
  if (!token) throw Error("Paste a TBA read key first");
  if (!/^\d{4}[a-z][a-z0-9_-]*$/.test(key) || !token)
    throw Error("Use a year and event code such as 2027vabla");
  async function get(route) {
    const res = await request(
      "https://www.thebluealliance.com/api/v3/event/" + key + "/" + route,
      {
        headers: { "X-TBA-Auth-Key": token },
        redirect: "error",
        signal: globalThis.AbortSignal?.timeout?.(
          route === "team_media" ? 8000 : 20000,
        ),
      },
    );
    if (route === "rankings" && res.status === 404) return null;
    if (!res.ok)
      throw Error(
        route + " HTTP " + res.status + " " + (await res.text()).slice(0, 180),
      );
    return res.json();
  }
  const [teams, matches, rank, media] = await Promise.all([
    get("teams/simple"),
    get("matches/simple"),
    get("rankings"),
    get("team_media").catch(() => null),
  ]);
  const ranks = Object.fromEntries(
    (rank?.rankings || []).map((r) => [r.team_key, r]),
  );
  const data = {
    key,
    tba: true,
    teams: {},
    schedule: [],
    reports: {},
    pit: {},
    lists: { Primary: {} },
    rankColumns: rankingColumns(rank, key),
    refreshed: Date.now(),
    types: ["All-rounder", "Scorer", "Support", "Defense"],
    field: "",
  };
  for (const t of teams)
    data.teams[t.team_number] = {
      name: t.nickname || "",
      ...rankFields(ranks[t.key]),
      city: t.city,
      state: t.state_prov,
      country: t.country,
    };
  data.schedule = matches
    .filter(
      (m) =>
        m.comp_level === "qm" &&
        ["red", "blue"].every((c) => m.alliances[c].team_keys.length === 3),
    )
    .map((m) => ({
      q: m.match_number,
      time: m.time,
      predicted_time: m.predicted_time,
      red: m.alliances.red.score,
      blue: m.alliances.blue.score,
      teams: ["red", "blue"].flatMap((c) =>
        m.alliances[c].team_keys.map((n) => n.slice(3)),
      ),
    }))
    .sort((a, b) => a.q - b.q);
  if (!teams.length) throw Error("No teams returned for " + key);
  try {
    attachPhotos(data, media);
    if (!Array.isArray(media)) data.mediaWarning = true;
  } catch {
    data.mediaWarning = true;
  }
  return data;
}
function safePhoto(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return "";
    if (
      !/(^|\.)(imgur\.com|smugmug\.com|thebluealliance\.com|staticflickr\.com|googleusercontent\.com|cloudfront\.net|smugmugusercontent\.com)$/i.test(
        url.hostname,
      )
    )
      return "";
    return url.href;
  } catch {
    return "";
  }
}
function attachPhotos(data, items) {
  const links = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    if (
      !item ||
      ![
        "imgur",
        "smugmug-photo",
        "cdphotothread",
        "photo",
        "image",
        "flickr",
      ].includes(item.type)
    )
      continue;
    const src = safePhoto(
      item.direct_url ||
        item.details?.original_url ||
        (item.type === "imgur" && /^[A-Za-z0-9]+$/.test(item.foreign_key)
          ? "https://i.imgur.com/" + item.foreign_key + ".jpg"
          : ""),
    );
    if (!src || !Array.isArray(item.team_keys) || item.team_keys.length !== 1)
      continue;
    const n = String(item.team_keys[0]).replace(/^frc/, "");
    if (!Object.hasOwn(data.teams, n)) continue;
    if (!links.has(n) || (item.preferred && !links.get(n).preferred))
      links.set(n, { src, preferred: !!item.preferred });
  }
  for (const [n, p] of links) data.teams[n].robotPhoto = p.src;
}

function rankingColumns(rank, key) {
  const read = (rows, defaults, p) =>
    Array.isArray(rows) && rows.length
      ? rows.map((r, i) => ({
          name: r.name || defaults[i] || "Stat " + (i + 1),
          precision: Number.isInteger(r.precision)
            ? Math.max(0, Math.min(4, r.precision))
            : p,
        }))
      : defaults.map((name) => ({ name, precision: p }));
  const season = key.startsWith("2026");
  return {
    sort: read(
      rank?.sort_order_info,
      season
        ? ["Ranking Score", "Avg Match", "Avg Auto Fuel", "Avg Tower"]
        : ["Ranking Score"],
      2,
    ),
    extra: read(
      rank?.extra_stats_info,
      season ? ["Total Ranking Points"] : [],
      0,
    ),
  };
}
function rankFields(r) {
  if (!r) return { rank: null };
  const rec = r.record,
    sort = r.sort_orders || [],
    extra = r.extra_stats || [];
  return {
    rank: r.rank,
    rs: sort[0] ?? null,
    record: rec ? [rec.wins, rec.losses, rec.ties].join("-") : null,
    official: {
      sort,
      extra,
      dq: r.dq ?? null,
      played: r.matches_played ?? null,
    },
  };
}

if (import.meta.main || process.argv[1]?.endsWith("import-tba.mjs")) {
  try {
    const data = await eventData(process.argv[2] || "", process.env.TBA_KEY);
    const file = data.key + "-" + Date.now() + ".json";
    writeFileSync(file, JSON.stringify(data), { flag: "wx" });
    console.log("Import in Gryphon Setup:", file);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
