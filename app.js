const $ = (id) => document.getElementById(id),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
const tabs = ["Rankings", "Matches", "Pits", "Strategy", "Picklist", "Setup", "Analytics"],
  tiers = [
    "First pick",
    "Second pick",
    "Backup",
    "Do not pick",
    "Unsorted",
    "Taken",
  ];
const colors = ["#a4ed24", "#ffd161", "#ff85ce"];
const blank = (key) => ({
  key,
  teams: {},
  schedule: [],
  reports: {},
  pit: {},
  lists: { Primary: {} },

  types: [...config.types],
  field: config.field,
});
function demo() {
  let x = upgrade(blank(config.demo));
  x.lists.Primary = { tier: {}, order: {}, reason: {} };
  [
    "5549 Gryphon Robotics",
    "4414 HighTide",
    "1111 Power Hawks",
    "1885 ILITE",
    "1418 Vae Victis",
    "1717 Penguin Empire",
    "1731 Fresta Valley",
    "1629 GaCo",
    "449 Blair Robot Project",
    "2537 Space RAIDers",
    "614 Nighthawks",
    "623 Cougar Robotics",
  ].forEach((s, i) => {
    let [n, ...name] = s.split(" ");
    x.teams[n] = {
      name: name.join(" "),
      rank: [2, 1, 8, 3, 4, 6, 10, 5, 7, 12, 11, 9][i],
    };
    if (i < 9)
      x.pit[n] = {
        type: x.types[i % 4],
        drive: "Swerve",
        notes: "Practice profile",
        by: "Demo",
      };
    if (i > 0 && i < 5) {
      x.lists.Primary.tier[n] = i < 3 ? 0 : 1;
      x.lists.Primary.order[n] = (i - 1) % 2;
    }
  });
  let ids = Object.keys(x.teams);
  for (let q = 1; q <= 16; q++) {
    let teams = Array(6).fill(null);
    // Rotate within each six-team group
    teams = teams.map(
      (_, j) => ids[(q % 2) * 6 + ((j + Math.floor(q / 2)) % 6)],
    );
    x.schedule.push({ q, teams });
    if (q <= 12)
      teams.forEach((n) => {
        let i = Object.keys(x.teams).indexOf(n),
          r = x.teams[n].rank;
        x.reports[q + "-" + n] = {
          q,
          n,
          by: "Demo",
          values: [
            Math.max(0, 5 - Math.floor(r / 3) + (q % 3) - 1),
            19 - r + ((q * i + q) % 5),
          ],
          driver: 10 - Math.floor(r / 2),
          defense: 4 + (i % 7),
          auto: (q + i) % 7 ? "Yes" : "No",
          ran: (i + q) % 11 ? "Yes" : "No",
          path: [
            [0.16, 0.18 + (i % 3) * 0.28],
            [0.3, 0.19 + (i % 3) * 0.28],
            [0.42, 0.28 + (i % 3) * 0.25],
            [0.35, 0.41 + (i % 3) * 0.21],
          ],
          notes: "",
        };
      });
  }
  for (let r of Object.values(x.reports)) {
    r.answers = {
      ...Object.fromEntries(counts(x).map((z) => [z.id, 0])),
      autoCycles: r.values[0],
      teleopCycles: r.values[1],
      driver: Math.ceil(r.driver / 2),
      defense: Math.ceil(r.defense / 2),
      auto: r.auto,
      ran: r.ran,
    };
    r.strokes = [r.path];
    for (let k of ["driver", "defense", "auto", "ran", "path", "values"])
      delete r[k];
  }
  x.questions.find((q) => q.id === "autoCycles").pts = 2;
  x.questions.find((q) => q.id === "teleopCycles").pts = 1;
  return normalize(x);
}
let db,
  x,
  page = 0,
  team,
  sort = "output",
  dir = -1,
  list = "Primary",
  overlay = [],
  timer;
function say(t) {
  $("msg").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("msg").textContent = ""), 3500);
}
let activeTeam = null,
  editing = false,
  origin = null,
  editorOrigin = null,
  revision = 0;
function position() {
  return {
    y: window.scrollY || 0,
    left: document.querySelector(".scroll")?.scrollLeft || 0,
    top: document.querySelector(".scroll")?.scrollTop || 0,
    filter: $("search")?.value || "",
    pitSearch: $("pitSearch")?.value,
    pending: $("pitPending")?.checked,
    metric: $("metric")?.value,
    paths: overlay.map((_, i) => $("r" + i)?.value),
  };
}
function restore(pos) {
  if (!pos) return;
  if (page === 0 && !activeTeam && $("search")) {
    $("search").value = pos.filter;
    rows();
  }
  if (page === 2 && !activeTeam && $("pitSearch")) {
    $("pitSearch").value = pos.pitSearch || "";
    $("pitPending").checked = !!pos.pending;
    filterPits();
  }
  if (activeTeam && pos.metric != null) {
    $("metric").value = pos.metric;
    plot(activeTeam);
  }
  if (page === 3 && !activeTeam) {
    pos.paths.forEach((q, i) => {
      if (q && $("r" + i)) $("r" + i).value = q;
    });
    routes();
  }
  let box = document.querySelector(".scroll");
  if (box) {
    box.scrollLeft = pos.left;
    box.scrollTop = pos.top || 0;
  }
  window.scrollTo(0, pos.y);
}
function backToTab() {
  let pos = origin;
  go(page);
  restore(pos);
  checkpoint();
}
function closeEditor() {
  let pos = editorOrigin,
    n = activeTeam;
  editing = false;
  dirty = false;
  stroke = null;
  editorArgs = null;
  if (n) profile(n, true);
  else go(page);
  restore(pos);
  checkpoint();
}
const ids = () => Object.keys(x.teams),
  reports = (n) =>
    Object.values(x.reports)
      .filter((a) => a.n == n)
      .sort((a, b) => a.q - b.q);
function avg(a) {
  a = a.filter(Number.isFinite);
  return a.length
    ? Math.round((10 * a.reduce((s, v) => s + v, 0)) / a.length) / 10
    : null;
}
function stats(n) {
  let a = reports(n),
    rate = (k) =>
      avg(
        a.map((r) =>
          r.answers[k] === "Yes" ? 100 : r.answers[k] === "No" ? 0 : null,
        ),
      );
  return {
    ...performance(a),
    n,
    rank: x.teams[n].rank,
    count: a.length,
    auto: rate("auto"),
    ran: rate("ran"),
    driver: avg(a.map((r) => r.answers.driver)),
    defense: avg(a.map((r) => r.answers.defense)),
    ...Object.fromEntries(
      ["auto", "teleop", "end"].map((p) => [
        p + "Pts",
        avg(a.map((r) => phaseScore(r, p))),
      ]),
    ),
    values: counts(x).map((z) => avg(a.map((r) => r.answers[z.id]))),
  };
}
const fmt = (v, u = "") => (v == null ? "—" : v + u);
const opt = (v, t = v, s) =>
  '<option value="' +
  esc(v) +
  '" ' +
  (s == v ? "selected" : "") +
  ">" +
  esc(t) +
  "</option>";
const choices = (s, arr = ids()) =>
  arr.map((n) => opt(n, n + " · " + x.teams[n].name, s)).join("");
const link = (n) =>
  '<button class=link onclick="profile(' + n + ')">' + n + "</button>";
const badge = (n) =>
  x.pit[n]
    ? "<span class=pill>Pit complete</span>"
    : '<span class="pill warn">Pit pending</span>';
function go(p) {previewState=null;backgroundDirty=false;
  normalize(x);
  if (
    editing &&
    !recovering &&
    dirty &&
    !confirm("Discard unsaved changes and leave this report?")
  )
    return;
  dirty = false;
  stroke = null;
  editorArgs = null;
  revision++;
  editing = false;
  activeTeam = null;
  origin = null;
  editorOrigin = null;
  const navLeft = $("nav").scrollLeft;
  page = p;
  $("eventBtn").textContent = x.key + " ▾";
  // Keep saved screen IDs stable. Setup is 5, Analytics is 6.
  $("nav").innerHTML = [0,1,2,3,4,6,5]
    .map(
      (i) =>
        '<button class="' +
        (i === p ? "on" : "") +
        '" onclick="go(' +
        i +
        ')">' +
        tabs[i] +
        "</button>",
    )
    .join("");
  $("nav").scrollLeft = navLeft;
  $("root").innerHTML =
    "<small>" +
    esc(x.key.toUpperCase()) +
    " &nbsp; / &nbsp; " +
    (x.key === config.demo ? "SIMULATED DATA" : "DEVICE STORAGE") +
    "</small><div id=view></div>";
  [rankings, matches, pits, strategy, board, setup, charts][p]();
  window.scrollTo(0, 0);
  checkpoint();statusLive();
}
let standingsMode = "official",
  officialSort = 0,
  officialAscending = true;
function standingsData() {
  const schema = x.rankColumns || rankingColumns(null, x.key);
  const build = (key, fields) =>
    fields.map((f, i) => ({
      title: f.name,
      p: f.precision,
      get: (t) =>
        t.official?.[key]?.[i] ??
        (key === "sort" && i === 0 && t.rs != null ? Number(t.rs) : null),
    }));
  return [
    { title: "Rank", get: (t) => t.rank },
    { title: "Team", get: (_, n) => +n },
    ...build("sort", schema.sort),
    { title: "Record (W-L-T)", get: (t) => t.record },
    { title: "DQ", get: (t) => t.official?.dq },
    { title: "Played", get: (t) => t.official?.played },
    ...build("extra", schema.extra),
  ];
}
function cellText(f, t, n) {
  const v = f.get(t, n);
  if (v == null) return "—";
  return typeof v === "number" && Number.isInteger(f.p)
    ? v.toFixed(f.p)
    : String(v);
}
function switchView(v) {
  const filter = $("search")?.value || "";
  standingsMode = v;
  rankings();
  $("search").value = filter;
  rows();
  checkpoint();
}
function officialOrder(i) {
  officialAscending = officialSort === i ? !officialAscending : i < 2;
  officialSort = i;
  rows();
}
function officialRows() {
  const cols = standingsData(),
    term = $("search").value.trim().toLowerCase();
  if (!cols[officialSort]) officialSort = 0;
  const col = cols[officialSort];
  const list = ids().filter((n) =>
    (n + " " + x.teams[n].name).toLowerCase().includes(term),
  );
  list.sort((a, b) => {
    const l = col.get(x.teams[a], a),
      r = col.get(x.teams[b], b);
    if (l == null || r == null) return (l == null) - (r == null);
    return (
      (officialAscending ? 1 : -1) *
      (typeof l === "number"
        ? l - r
        : String(l).localeCompare(String(r), "en", { numeric: true }))
    );
  });
  $("table").innerHTML =
    `<table class=official><thead><tr>${cols.map((c, i) => `<th aria-sort="${i === officialSort ? (officialAscending ? "ascending" : "descending") : "none"}"><button onclick="officialOrder(${i})">${esc(c.title)}${i === officialSort ? (officialAscending ? " ↑" : " ↓") : ""}</button></th>`).join("")}</tr></thead>
 <tbody>${list.map((n) => `<tr class="${String(n) === config.home ? "homeTeam" : ""}">${cols.map((c, i) => `<td>${i === 1 ? link(n) + "<small>" + esc(x.teams[n].name) + "</small>" : esc(cellText(c, x.teams[n], n))}</td>`).join("")}</tr>`).join("")}</tbody></table>${list.length ? "" : "<p>No teams match this search.</p>"}`;
}
function standingPanel() {
  const loaded = ids().some((n) => x.teams[n].official);
  return `<div class=row><h2>Qualification standings</h2><input id=search class=end placeholder="Team number or name" oninput="rows();checkpoint()"></div>
 <p><small>${loaded ? "The Blue Alliance · " + esc(x.key) + " · Qualification averages reflect alliance results." : "Detailed standings unavailable. Refresh in Setup or load a practice event."} Select a team for its profile.</small></p><div class=scroll id=table></div>`;
}
function teamStandings(n) {
  const t = x.teams[n];
  if (!t.official) return "";
  return `<details open><summary>Official standings</summary><div class=standFacts>${standingsData()
    .filter((_, i) => i !== 1)
    .map(
      (c) =>
        `<div><small>${esc(c.title)}</small><b>${esc(cellText(c, t, n))}</b></div>`,
    )
    .join("")}</div></details>`;
}

function rankings() {
  let total = Object.keys(x.reports).length,
    pit = Object.keys(x.pit).length;
  $("view").innerHTML =
    "<div class=hero><div class=row><h1>" +
    "Alliance scouting" +
    '</h1><button class="blue end" onclick="go(1)">＋ Scout match</button></div><div class=grid>' +
    [
      [ids().length, "Event teams"],
      [total, "Robot reports"],
      [pit + " / " + ids().length, "Pit coverage"],
      [ids().filter((n) => x.lists.Primary.tier[n] < 3).length, "Shortlisted"],
    ]
      .map(
        ([v, t]) =>
          "<div><div class=big>" + v + "</div><small>" + t + "</small></div>",
      )
      .join("") +
    '</div></div><section><div class="row rankTabs"><button id=officialTab>Official standings</button><button id=scoutTab>Scouting rankings</button><button onclick="go(6)">Analytics</button></div><div id=rankPane><details><summary>Performance trends</summary>' +
    insights() +
    '</details><p><button onclick="exportStats()">Export analytics CSV</button></p><div class=row><h2>Team rankings</h2><input class=end id=search placeholder="Find team or robot type" oninput="rows();checkpoint()"><button onclick="go(3)">Compare ↗</button></div><p><small>Select a heading to sort. Auto and uptime show success rates. Points require every weighted field. SD measures consistency. Last 3 uses complete scores in the last three reports. Set weights in Setup.</small></p><div class=scroll id=table></div></div></section>';
  $("officialTab").onclick = () => switchView("official");
  $("scoutTab").onclick = () => switchView("scouts");
  $(standingsMode === "official" ? "officialTab" : "scoutTab").classList.add(
    "blue",
  );
  if (standingsMode === "official") $("rankPane").innerHTML = standingPanel();
  rows();
}
function rows() {
  if (standingsMode === "official") return officialRows();
  let data = ids()
    .map(stats)
    .filter((a) =>
      [a.n, x.teams[a.n].name, x.pit[a.n]?.type]
        .join(" ")
        .toLowerCase()
        .includes($("search").value.toLowerCase()),
    );
  let cols = {
    n: "Team",
    rank: "TBA",
    count: "Reports",
    auto: "Auto success",
    autoPts: "Auto pts",
    teleopPts: "Teleop pts",
    endPts: "End pts",
    ...Object.fromEntries(names(x).map((v, i) => ["metric" + i, v])),
    points: "Est. pts",
    sd: "SD",
    recent: "Last 3",
    ran: "Uptime",
    driver: "Driver",
    defense: "Defense",
  };
  for (let a of data) a.values.forEach((v, i) => (a["metric" + i] = v));
  data.sort((a, b) =>
    a[sort] == null
      ? b[sort] == null
        ? 0
        : 1
      : b[sort] == null
        ? -1
        : dir * (a[sort] - b[sort]),
  );
  let max = Math.max(1, ...data.map((a) => a.points));
  $("table").innerHTML =
    "<table><thead><tr>" +
    Object.entries(cols)
      .map(
        ([k, t]) =>
          "<th onclick=\"order('" +
          k +
          "')\">" +
          esc(t) +
          (sort === k ? (dir === 1 ? " ↑" : " ↓") : "") +
          "</th>",
      )
      .join("") +
    "</tr></thead><tbody>" +
    data
      .map(
        (a) =>
          "<tr><td>" +
          link(a.n) +
          " " +
          esc(x.teams[a.n].name) +
          "<small>" +
          esc(x.pit[a.n]?.type || "Pit pending") +
          "</small></td><td>" +
          fmt(a.rank) +
          (x.teams[a.n].record
            ? "<small>" + esc(x.teams[a.n].record) + " W-L-T</small>"
            : "") +
          "</td><td>" +
          a.count +
          "</td><td>" +
          fmt(a.auto, "%") +
          "</td><td>" +
          fmt(a.autoPts) +
          "</td><td>" +
          fmt(a.teleopPts) +
          "</td><td>" +
          fmt(a.endPts) +
          "</td>" +
          a.values.map((v) => "<td>" + fmt(v) + "</td>").join("") +
          "<td><div class=row><b>" +
          fmt(a.points) +
          '</b><div class=barplot style="min-width:60px"><div style="width:' +
          (100 * a.points) / max +
          '%"></div></div></div><small>' +
          a.samples +
          " scored</small></td><td>" +
          fmt(a.sd) +
          "</td><td>" +
          fmt(a.recent) +
          "</td><td>" +
          fmt(a.ran, "%") +
          "</td><td>" +
          fmt(a.driver) +
          "</td><td>" +
          fmt(a.defense) +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table>" +
    (data.length ? "" : "<p>No matching teams. Check Setup to add teams.</p>");
}
function order(k) {
  dir = k === sort ? -dir : ["rank", "n"].includes(k) ? 1 : -1;
  sort = k;
  rows();
}
let path = [],
  stroke = null,
  editorArgs = null,
  dirty = false,
  recovering = false;
const checkpointKey = "gryphon5549-screen-v7";
function checkpoint() {
  if (!x || recovering) return;
  try {
    const screen = {
      standingsMode,
      onlyHome,
      queue,
      key: x.key,
      page,
      activeTeam,
      overlay,
      list,
      sort,
      dir,
      origin,
      pos: position(),
      editorOrigin,
    };
    if (editing && editorArgs) {
      const values = {};
      for (const el of $("entry").querySelectorAll("input,select,textarea"))
        if (el.type !== "file") values[el.id] = el.value;
      screen.draft = { args: editorArgs, values, path, dirty };
    }
    localStorage[checkpointKey] = JSON.stringify(screen);
  } catch {}
}
function changed() {
  dirty = true;
  checkpoint();
}
function reopen() {
  let screen;
  try {
    screen = JSON.parse(localStorage[checkpointKey]);
  } catch {
    return false;
  }
  if (
    !screen ||
    screen.key !== x.key ||
    !Number.isInteger(screen.page) ||
    !tabs[screen.page]
  )
    return false;
  recovering = true;
  try {
    overlay = screen.overlay.filter((n) => x.teams[n]);
    list = Object.hasOwn(x.lists, screen.list) ? screen.list : "Primary";
    sort = screen.sort;
    dir = screen.dir;
    onlyHome = !!screen.onlyHome;
    standingsMode = screen.standingsMode === "scouts" ? "scouts" : "official";
    go(screen.page);
    if (screen.activeTeam && x.teams[screen.activeTeam]) {
      profile(screen.activeTeam);
      origin = screen.origin;
    }
    const d = screen.draft;
    if (d && ids().length && (!d.args[0] || x.teams[d.args[0]])) {
      record(...d.args);
      queue = !!screen.queue;
      editorOrigin = screen.editorOrigin;
      for (const el of $("entry").querySelectorAll("input,select,textarea"))
        if (el.type !== "file" && Object.hasOwn(d.values, el.id))
          el.value = d.values[el.id];
      dirty = d.dirty;
      path = d.path;
      if (!d.args[2]) paint([path]);
      say("Report restored · unsaved");
    }
    restore(screen.pos);
    return true;
  } catch {
    return false;
  } finally {
    recovering = false;
  }
}
window.addEventListener("pagehide", checkpoint);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) checkpoint();
});
document.addEventListener("change", checkpoint);

const field = "<canvas width=1000 height=500 id=field></canvas>";
const upload = async (file) => {
  if (!file) return "";
  let im = await createImageBitmap(file),
    c = document.createElement("canvas"),
    s = Math.min(1, 1200 / im.width, 900 / im.height);
  c.width = im.width * s;
  c.height = im.height * s;
  c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
};
function step(j, d) {
  let el = $("m" + j);
  el.value = Math.max(0, +el.value + d);
  changed();
}
function record(n, q, pit = false) {
  queue = false;
  if (!ids().length) return say("Add teams in Setup first");
  revision++;
  editorOrigin = position();
  editing = true;
  editorArgs = [n, q, pit];
  dirty = false;
  stroke = null;
  window.scrollTo(0, 0);
  let a = (pit ? x.pit[n] : x.reports[q + "-" + n]) || {};
  path = structuredClone(a.legacy ? [] : a.strokes || []);
  const pick = (k, t, opts) =>
    "<label>" +
    t +
    '<select id="' +
    k +
    '">' +
    opts.map((v) => opt(v, v || "Unknown", a[k])).join("") +
    "</select></label>";
  $("view").innerHTML =
    "<div id=entry role=form><section><h2>" +
    (pit ? "Pit report" : "Match report") +
    "</h2><label>Team<select id=num " +
    (n ? "disabled" : "") +
    ">" +
    choices(n) +
    "</select></label>" +
    (pit
      ? ""
      : '<label>Qualification match<input id=q type=number min=1 required value="' +
        (q || "") +
        '" ' +
        (q ? "disabled" : "") +
        "></label>") +
    (x.roster?.length
      ? "<label>Scout<select required id=by>" +
        opt("", "Choose scout") +
        x.roster.map((n) => opt(n, n, localStorage.scout)).join("") +
        "</select></label>"
      : '<label>Your initials<input id=by required value="' +
        esc(localStorage.scout) +
        '"></label>') +
    (pit
      ? photo(n) +
        pick("type", "Robot type", ["", ...x.types]) +
        pick("drive", "Drivetrain", [
          "",
          "Swerve",
          "Tank",
          "Mecanum",
          "Other",
        ]) +
        '<label>Robot photo<input id=photo type=file accept="image/*"></label>'
      : formQuestions(a, pick)) +
    '<label>Notes<textarea rows=3 id=notes placeholder="Capabilities, endgame, failures, context">' +
    esc(a.notes) +
    "</textarea></label><div class=sticky><button type=button id=commitReport class=blue>Save report</button> <button type=button id=discardReport>Cancel</button></div></section></div>";
  if (!pit) {
    draw();
    if (a.legacy)
      say("Legacy route has unknown orientation. Redraw before saving.");
  }
  const entry = $("entry");
  entry.oninput = entry.onchange = changed;
  entry.onclick = (e) => e.stopPropagation();
  $("discardReport").onclick = (e) => {
    e.stopPropagation();
    if (stroke === null && (!dirty || confirm("Discard this unsaved report?")))
      closeEditor();
  };
  checkpoint();
  $("commitReport").onclick = async (e) => {
    e.stopPropagation();
    if (stroke !== null || !editing || entry !== $("entry")) return;
    for (const el of entry.querySelectorAll("input,select,textarea"))
      if (!el.reportValidity()) return;
    let n = $("num").value,
      by = $("by").value.trim(),
      notes = $("notes").value;
    if (!by) return say("Enter scout initials");
    localStorage.scout = by;
    if (pit) {
      try {
        const photo = (await upload($("photo").files[0])) || a.photo || "";
        if (entry !== $("entry")) return;
        x.pit[n] = {
          ...authors(x.pit[n], by),
          notes,
          type: $("type").value,
          drive: $("drive").value,
          photo,
        };
      } catch {
        return say("Use a JPG or PNG image.");
      }
    } else {
      let q = +$("q").value,
        k = q + "-" + n,
        m = x.schedule.find((m) => m.q === q);
      if (m && !m.teams.includes(n)) return say("Team is not in this match.");
      if (
        x.reports[k] &&
        !confirm("Replace the existing report for Q" + q + " team " + n + "?")
      )
        return;
      x.reports[k] = {
        ...authors(x.reports[k], by),
        archivedCounts: x.reports[k]?.archivedCounts,
        n,
        q,
        notes,
        strokes: a.legacy && !path.length ? a.strokes : path,
        legacy: !!(a.legacy && !path.length),
        answers: readAnswers(),
      };
    }
    save();
  };
}
function summary(n) {
  let a = stats(n),
    p = x.pit[n];
  return (
    (x.teams[n].record
      ? "<b>TBA #" +
        esc(x.teams[n].rank) +
        " · " +
        esc(x.teams[n].record) +
        " W-L-T · Ranking score " +
        esc(x.teams[n].rs) +
        "</b>"
      : "") +
    "<h2>" +
    link(n) +
    " " +
    esc(x.teams[n].name) +
    "</h2><small>" +
    a.count +
    " reports · " +
    fmt(a.points) +
    " pts · SD " +
    fmt(a.sd) +
    " · Last 3 " +
    fmt(a.recent) +
    " · " +
    esc(p?.type) +
    " " +
    esc(p?.drive) +
    "</small><p>" +
    a.values
      .map((v, j) => esc(names(x)[j]) + " <b>" + fmt(v) + "</b>")
      .join("<br>") +
    "</p>Auto " +
    fmt(a.auto, "%") +
    " · Uptime " +
    fmt(a.ran, "%") +
    "<br>Driver " +
    fmt(a.driver) +
    " · Defense " +
    fmt(a.defense) +
    "<p>" +
    esc(p?.notes) +
    "</p>" +
    (p
      ? "<small>Pit by " +
        esc(p.by) +
        (p.editedBy ? " · Edited by " + esc(p.editedBy) : "") +
        "</small>"
      : "")
  );
}
function profile(n, returning = false) {
  revision++;
  if (activeTeam == n && !returning) return;
  if (!returning) origin = position();
  activeTeam = n;
  let a = reports(n),
    p = x.pit[n];
  $("view").innerHTML =
    '<button onclick="backToTab()">← Back</button><section>' +
    summary(n) +
    teamStandings(n) +
    photo(n, true) +
    '<div class=row><button onclick="record(' +
    n +
    ',0,true)">Pit report</button><button class=blue onclick="overlay=[' +
    n +
    '];go(3)">Compare paths</button></div></section><section><select id=metric onchange="plot(' +
    n +
    ')">' +
    [
      opt("points", "Estimated points", "points"),
      ...names(x).map((m, i) => opt(i, m)),
    ].join("") +
    "</select><div id=plot class=plot></div></section>" +
    a
      .map(
        (r) =>
          '<article><button onclick="record(' +
          n +
          "," +
          r.q +
          ')">Q' +
          r.q +
          " · Edit</button> " +
          esc(r.by) +
          (r.editedBy ? " · Edited by " + esc(r.editedBy) : "") +
          ' <button onclick="showQR(' +
          r.q +
          "," +
          n +
          ')">QR</button> ' +
          esc(r.answers.endgame) +
          " · " +
          fmt(points(r)) +
          " pts &nbsp; " +
          esc(r.notes) +
          "<small>Auto " +
          esc(r.answers.auto || "—") +
          " · Full match " +
          esc(r.answers.ran || "—") +
          " · " +
          counts(x)
            .map((z) => fmt(r.answers[z.id]))
            .join(" / ") +
          "</small></article>",
      )
      .join("");
  plot(n);
  window.scrollTo(0, 0);
  checkpoint();
}
function plot(n) {
  let a = reports(n),
    v = a.map((r) =>
      $("metric").value === "points"
        ? points(r)
        : r.answers[counts(x)[+$("metric").value]?.id],
    );
  $("plot").innerHTML =
    a
      .map(
        (r, i) =>
          "<div>" +
          fmt(v[i]) +
          '<span style="height:' +
          (85 * v[i]) / Math.max(1, ...v) +
          'px"></span>Q' +
          r.q +
          "</div>",
      )
      .join("") || "No reports yet";
}
function strategy() {
  const scores = Object.fromEntries(
    ids().map((n) => [n, stats(n).points ?? -1]),
  );
  let pool = [
    ...new Set([
      ...overlay.filter((n) => x.teams[n]).map(String),
      ...[config.home, ...ids().sort((a, b) => scores[b] - scores[a])].filter(
        (n) => x.teams[n],
      ),
    ]),
  ];
  overlay = pool.slice(0, 3);
  $("view").innerHTML =
    '<h1>Alliance strategy</h1><select aria-label="Match preview" onchange="preview(this.value)"><option value="">Preview a match</option>' +
    x.schedule.map((m) => opt(m.q, "Q" + m.q)).join("") +
    "</select><p>Compare starting positions and shared lanes. Crossings require a timing check.</p><div class=grid>" +
    overlay
      .map(
        (n, i) =>
          '<article style="border-top:5px solid ' +
          colors[i] +
          '"><select aria-label="Robot ' +
          (i + 1) +
          '" onchange="swap(' +
          i +
          ',this.value)">' +
          choices(n) +
          "</select><p><select id=r" +
          i +
          ' onchange="routes()">' +
          (reports(n)
            .reverse()
            .filter((r) => r.strokes?.length && !r.legacy)
            .map((r) =>
              opt(r.q, "Q" + r.q + " · Auto " + (r.answers.auto || "unknown")),
            )
            .join("") || opt("", "No route recorded")) +
          "</select></p>" +
          photo(n) +
          summary(n) +
          "</article>",
      )
      .join("") +
    "</div><section>" +
    field +
    "<small>Circle = start · Square = finish · " +
    (x.field
      ? "Event field"
      : "Practice grid. Upload the season field in Setup.") +
    "</small></section>";
  routes();
}
function swap(i, n) {
  let j = overlay.indexOf(n);
  if (j >= 0) overlay[j] = overlay[i];
  overlay[i] = n;
  strategy();
}
function routes() {
  paint(overlay.map((n, i) => x.reports[$("r" + i).value + "-" + n]?.strokes));
}
function download(light = false) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [JSON.stringify(x, (k, v) => (light && k === "photo" ? undefined : v))],
      { type: "application/json" },
    ),
  );
  a.download = x.key + "-" + Date.now() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function setup() {
  $("view").innerHTML =
    "<h1>Event setup</h1>" +
    importTools() + connectionPanel() +
    '<div class=grid><section><h2>Workspace</h2><label>Switch event<select id=events onchange="load(this.value)"></select></label><label>New event key<input id=key placeholder="2027practice"></label><button onclick="createEvent()">Create event</button><hr><label>Team number<input id=number type=number></label><label>Nickname<input id=nickname></label><button onclick="addTeam()">Add team</button></section><section><h2>Season settings</h2>' +
    fieldSettings() +
    "<label>Endgame outcomes and points<textarea id=outcomes rows=4>" +
    esc(
      Object.entries(endOptions(x))
        .map(([k, v]) => k + "=" + v)
        .join("\n"),
    ) +
    "</textarea></label><small>One outcome per line, e.g. Climb=10. Zero defaults until rules are configured.</small><label>Robot types, one per line<textarea rows=4 id=types>" +
    esc(x.types.join("\n")) +
    '</textarea></label><label>Field image (landscape, 2:1)<input type=file accept="image/*" id=image></label><button class=blue onclick="configure()">Save settings</button></section><section><h2>Transfer data</h2><p>Use the TBA panel above or load a scout export. Open its JSON here for teams, qualification matches and official ranks.</p><button class=blue onclick="download()">Export event JSON</button> <button onclick="download(true)">Without photos</button><p>Share an initial export with scouts. Merge their exports on one strategy laptop. Newer reports and pit profiles win. Equal-time conflicts keep the local version. Picklists stay on the strategy laptop.</p><label>TBA or scout JSON<input type=file id=file accept=".json"></label><button onclick="receive()">Import or merge</button><p id=result></p><small>Local browser storage only. Export regularly, especially before moving the app.</small></section></div>';
  db.transaction("events").objectStore("events").getAllKeys().onsuccess = (
    e,
  ) => {
    if ($("events"))
      $("events").innerHTML = [
        ...new Set([config.demo, x.key, ...e.target.result]),
      ]
        .map((k) => opt(k, k, x.key))
        .join("");
  };
}
function createEvent() {
  let k = $("key").value.trim().toLowerCase();

  if (!/^[0-9]{4}[a-z][a-z0-9_-]*$/.test(k))
    return say("Use a year and event code, e.g. 2027practice");
  db.transaction("events").objectStore("events").get(k).onsuccess = (e) => {
    if (e.target.result) return load(k);
    overlay = [];
    list = "Primary";
    save(blank(k));
  };
}
function addTeam() {
  let n = $("number").value;
  if (!/^[1-9]\d{0,5}$/.test(n) || x.teams[n])
    return say("Enter a new team number");
  x.teams[n] = { name: $("nickname").value.trim() };
  save();
}
async function configure() {
  try {
    const next = structuredClone(x),
      lines = (id) =>
        $(id)
          .value.split("\n")
          .map((v) => v.trim())
          .filter(Boolean);
    counts(next).forEach(
      (q, i) => (q.pts = $("w" + i).valueAsNumber ?? Number($("w" + i).value)),
    );
    const outcomes = Object.fromEntries(
      lines("outcomes").map((v) => {
        const [n, w] = v.split("=");
        return [n.trim(), Number(w)];
      }),
    );
    if (
      Object.values(x.reports).some(
        (r) => r.answers.endgame && !Object.hasOwn(outcomes, r.answers.endgame),
      )
    )
      throw Error("Retain used outcomes");
    next.questions.find((q) => q.id === "endgame").options = outcomes;
    checkQuestions(next.questions);
    next.types = lines("types");
    next.roster = lines("roster");
    next.symmetry = $("symmetry").value;
    next.field = (await upload($("image").files[0])) || x.field;
    sort = scoring(next) ? "points" : "rank";
    dir = sort === "points" ? -1 : 1;
    save(next);
  } catch (e) {
    say(e.message);
  }
}
async function receive() {
  try {
    importData(JSON.parse(await $("file").files[0].text()));
  } catch (e) {
    say(e.message);
  }
}
