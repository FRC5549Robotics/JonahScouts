const config = {
  home: "5549",
  demo: "2027-demo",
  start: "2027-demo",
  types: ["All-rounder", "Scorer", "Support", "Defense"],
  field: "",
};
function cleanList(l = {}, teams = x.teams) {
  let tier = {},
    order = {},
    reason = {};
  const input = l.tier || l,
    positions = l.order || {};
  for (const n of Object.keys(teams)) {
    if (n === config.home) continue;
    const t = input[n];
    tier[n] = Number.isInteger(t) && t >= 0 && t < tiers.length ? t : 4;
    order[n] = positions[n] ?? l["p" + n] ?? Infinity;
    if (typeof l.reason?.[n] === "string") reason[n] = l.reason[n];
  }
  tiers.forEach((_, i) =>
    Object.keys(tier)
      .filter((n) => tier[n] === i)
      .sort((a, b) => order[a] - order[b])
      .forEach((n, j) => (order[n] = j)),
  );
  return { tier, order, reason };
}
function normalize(e) {
  upgrade(e);
  for (let name of Object.keys(e.lists))
    e.lists[name] = cleanList(e.lists[name], e.teams);
  return e;
}
function authors(old, who) {
  return {
    by: old?.by || who,
    editedBy: old ? who : "",
    updatedAt: Math.max(Date.now(), (old?.updatedAt || 0) + 1),
  };
}
function resolveRecord(old, r, conflicts, label) {
  if (!old || (r.updatedAt || 0) > (old.updatedAt || 0)) return r;
  if ((r.updatedAt || 0) < (old.updatedAt || 0)) return old;
  const canonical = (v) =>
    v.answers
      ? JSON.stringify([
          v.by,
          v.editedBy || "",
          v.notes || "",
          Object.entries(v.answers)
            .filter(([, a]) => a !== null && a !== "")
            .sort(),
          !!v.legacy,
        ])
      : JSON.stringify(Object.entries(v).sort());
  if (canonical(r) === canonical(old)) {
    if (JSON.stringify(old.strokes) === JSON.stringify(r.strokes))
      return old.compact ? r : old;
    if (
      (r.compact || old.compact) &&
      packPath(r.strokes) === packPath(old.strokes)
    )
      return old.compact ? r : old;
  }
  conflicts.push(label);
  return old;
}
function points(r) {
  const active = ["auto", "teleop", "end", "post"].filter((p) =>
    x.questions.some(
      (q) =>
        q.phase === p &&
        (q.pts || Object.values(q.options || {}).some(Boolean)),
    ),
  );
  const v = active.map((p) => phaseScore(r, p));
  return !v.length || v.includes(null)
    ? null
    : Math.round(100 * v.reduce((a, b) => a + b, 0)) / 100;
}
function performance(a) {
  const all = a.map(points),
    v = all.filter(Number.isFinite),
    n = v.length;
  const mean = v.reduce((s, p) => s + p, 0) / n;
  const sd =
    n > 1
      ? Math.round(
          10 * Math.sqrt(v.reduce((s, p) => s + (p - mean) ** 2, 0) / n),
        ) / 10
      : null;
  return { points: avg(v), samples: n, sd, recent: avg(all.slice(-3)) };
}
function audit(m, side) {
  const values = m.teams
    .slice(side * 3, side * 3 + 3)
    .map((n) => x.reports[m.q + "-" + n])
    .map((r) => (r ? points(r) : null));
  const actual = side ? m.blue : m.red;
  if (
    values.length !== 3 ||
    !values.every(Number.isFinite) ||
    !Number.isFinite(actual) ||
    actual < 0
  )
    return "—";
  const delta =
    Math.round(10 * (values.reduce((a, b) => a + b, 0) - actual)) / 10;
  return (delta > 0 ? "+" : "") + delta;
}
