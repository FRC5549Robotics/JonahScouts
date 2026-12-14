function analytics() {
  const rows = [];
  for (const n of ids()) {
    const a = stats(n);
    for (const r of reports(n)) {
      rows.push([
        Number(n),
        Number(r.q),
        points(r),
        a.points,
        a.sd,
        a.recent,
        a.samples,
        a.rank ?? null,
        a.auto,
        a.ran,
        ...counts(x).map((q) => r.answers[q.id]),
      ]);
    }
  }
  return [
    "team,qualification,points,average,sd,last_three,samples,rank,auto_pct,uptime_pct," +
      counts(x)
        .map((q) => "count_" + q.id)
        .join(","),
    ...rows.map((row) =>
      row.map((v) => (Number.isFinite(v) ? v : "")).join(","),
    ),
  ].join("\n");
}
function exportStats() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([analytics()], { type: "text/csv" }));
  a.download = x.key + "-metrics.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function insights() {
  const data = ids()
    .map(stats)
    .filter((a) => a.samples)
    .sort((a, b) => b.points - a.points);
  if (!data.length)
    return "<p>Set points in Setup and complete a weighted report to see the comparison.</p>";
  const max = Math.max(
    ...data.map((a) => Math.max(a.points, a.recent ?? 0)),
    1,
  );
  return `<p>Top 12 by estimated points. Green shows the full average. The black marker shows the last three reports with missing scores excluded.</p>
 ${data
   .slice(0, 12)
   .map(
     (a) =>
       `<div class=row><span style="width:64px">${link(a.n)}</span><div class=barplot style="position:relative"><div style="width:${(100 * a.points) / max}%"></div>${a.recent === null ? "" : `<b style="position:absolute;height:14px;top:0;left:calc(${(100 * a.recent) / max}% - 2px);width:3px;background:black"></b>`}</div><small>${a.points} · SD ${fmt(a.sd)} · n=${a.samples}</small></div>`,
   )
   .join("")}`;
}
