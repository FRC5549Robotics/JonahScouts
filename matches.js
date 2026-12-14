const stations = ["Red 1", "Red 2", "Red 3", "Blue 1", "Blue 2", "Blue 3"];
let onlyHome = false,
  queue = false;
const station = () => Number(localStorage["station:" + x.key] ?? -1);
function assign(v) {
  localStorage["station:" + x.key] = v;
  matches();
}
function nextMatch(after = 0) {
  let i = station();
  if (i < 0) return say("Choose a station first");
  let m = x.schedule.find(
    (m) => m.q > after && m.teams[i] && !x.reports[m.q + "-" + m.teams[i]],
  );
  if (!m) return say("No later gaps. Check coverage for earlier matches.");
  record(m.teams[i], m.q);
  queue = true;
  checkpoint();
}
function matches(only = onlyHome) {
  onlyHome = only;
  checkpoint();
  const ms = x.schedule.filter((m) => !only || m.teams.includes(config.home)),
    i = station();
  const missing = ms
    .filter(
      (m) =>
        (m.red >= 0 && m.red != null) ||
        (m.blue >= 0 && m.blue != null) ||
        (m.predicted_time || m.time || Infinity) * 1000 < Date.now() ||
        m.teams.some((n) => x.reports[m.q + "-" + n]),
    )
    .reduce(
      (s, m) => s + m.teams.filter((n) => !x.reports[m.q + "-" + n]).length,
      0,
    );
  $("view").innerHTML =
    `<div class=row><h1>Match scouting</h1><button class=end onclick="shareReports()">Send unsent QR</button><button onclick="scan()">Scan QR</button><button onclick="record()">Manual entry</button></div>
 <section class=row><select aria-label="Station" onchange="assign(this.value)">${opt(-1, "Choose station", i) + stations.map((t, j) => opt(j, t, i)).join("")}</select>
 <button class=blue onclick="nextMatch()">Scout next match</button><small>Advances on save across the full schedule.</small></section>
 <div class=row><h2>Coverage · ${missing} missing in played matches</h2><button class=end onclick="matches(${!only})">${only ? "All matches" : config.home + " matches only"}</button></div>
 <p>Tap a team to scout. Green checks mark saved reports. Tap a match to preview it.</p>
 <small>Δ = scouted points minus official score. Requires three complete reports per side. Bonuses, penalties and untracked actions can explain gaps.</small>
 <section class=scroll><table class=coverage><thead><tr><th>Preview</th>${stations.map((s, j) => `<th class="${j < 3 ? "red" : "blueText"}">${s}</th>`).join("")}<th>Red / Blue</th><th>Δ R / B</th></tr></thead>
 <tbody>${ms
   .map(
     (
       m,
     ) => `<tr><td><button onclick="preview(${+m.q})">Q${+m.q} ↗</button><small>${esc(m.scheduled || (m.predicted_time || m.time ? new Date((m.predicted_time || m.time) * 1000).toLocaleTimeString() : ""))}</small></td>
 ${m.teams.map((n, j) => `<td class="${i === j ? "assigned" : ""}"><button class="${x.reports[m.q + "-" + n] ? "done" : ""}" onclick="record(${+n},${+m.q})">${n}${x.reports[m.q + "-" + n] ? " ✓" : ""}</button></td>`).join("")}
 <td>${esc(m.red ?? "—")} / ${esc(m.blue ?? "—")}</td><td>${audit(m, 0)} / ${audit(m, 1)}</td></tr>`,
   )
   .join("")}</tbody></table></section>`;
}
