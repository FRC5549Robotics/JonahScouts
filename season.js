function standardCounters() {
  return ["auto", "teleop"].map((phase) => ({
    id: phase + "Cycles",
    label: "Completed cycles",
    phase,
    type: "count",
    pts: 0,
  }));
}
const extras = [
  {
    id: "endgame",
    phase: "end",
    type: "choice",
    label: "Endgame",
    options: { None: 0, Park: 0, Climb: 0 },
  },
  ...["auto", "ran", "dead", "playedDefense"].map((id, i) => ({
    id,
    phase: "post",
    label: [
      "Auto completed",
      "Operational all match",
      "Disabled",
      "Played defense",
    ][i],
    type: "choice",
    options: Object.fromEntries(
      (i < 2
        ? ["Yes", "No"]
        : i === 2
          ? ["No", "Partly", "Whole"]
          : ["None", "Some", "Most"]
      ).map((t) => [t, 0]),
    ),
  })),
  ...["driver", "defense"].map((id, i) => ({
    id,
    type: "rating",
    phase: "post",
    label: i ? "Defense effectiveness" : "Driving",
    anchors: i
      ? [
          "No effect",
          "Slowed briefly",
          "Delayed cycles",
          "Forced misses",
          "Shut down",
        ]
      : ["Struggled", "Uneven", "Steady", "Precise", "Elite"],
  })),
  {
    id: "fouls",
    phase: "post",
    type: "count",
    label: "Observed fouls",
    pts: 0,
  },
];
const counts = (e) => e.questions.filter((z) => z.type === "count");
const names = (e) => counts(e).map((z) => z.phase + " · " + z.label);
const endOptions = (e) => e.questions.find((z) => z.id === "endgame").options;
function upgrade(e) {
  if (!e.questions) {
    let old = e.tba ? null : e.metrics;
    e.questions = [
      ...(old
        ? old.map((label, i) => ({
            id: "m" + i,
            label,
            phase: i ? "teleop" : "auto",
            type: "count",
            pts: e.weights?.[i] || 0,
          }))
        : standardCounters()),
      ...structuredClone(extras),
    ];
    if (e.endgame)
      e.questions.find((q) => q.id === "endgame").options = e.endgame;
    if (old)
      for (let q of e.questions)
        if (q.type === "rating")
          q.anchors = Array.from({ length: 10 }, (_, i) => String(i + 1));
    delete e.metrics;
    delete e.weights;
    delete e.endgame;
  }
  const retired = e.questions.filter((q) =>
    /^[at](L[123]|Ov|Miss)$/.test(q.id),
  );
  if (
    retired.length === 10 &&
    retired.every((q) =>
      ["Pantry L1", "Pantry L2", "Pantry L3", "Oven", "Misses"].includes(
        q.label,
      ),
    )
  ) {
    e.questions = [
      ...standardCounters(),
      ...e.questions.filter((q) => !retired.includes(q)),
    ];
    e.archivedQuestions = retired;
    for (const r of Object.values(e.reports)) {
      if (!r.answers) continue;
      r.archivedCounts = {};
      for (const q of retired) {
        r.archivedCounts[q.id] = r.answers[q.id];
        delete r.answers[q.id];
      }
      r.answers.autoCycles = null;
      r.answers.teleopCycles = null;
    }
  }
  e.symmetry ??= "mirror";
  for (let r of Object.values(e.reports)) {
    if (!r.answers) {
      r.answers = Object.fromEntries(
        e.questions.map((z) => [
          z.id,
          z.id.match(/^m\d+$/)
            ? (r.values?.[+z.id.slice(1)] ?? null)
            : (r[z.id] ?? null),
        ]),
      );
      for (let q of e.questions) delete r[q.id];
      delete r.values;
    }
    if (!r.strokes) {
      r.strokes = r.path?.length ? [r.path] : [];
      if (r.strokes.length) r.legacy = true;
      delete r.path;
    }
  }
  return e;
}
function phaseScore(r, phase) {
  const qs = x.questions.filter(
    (q) =>
      q.phase === phase &&
      (q.pts || Object.values(q.options || {}).some(Boolean)),
  );
  if (!qs.length) return null;
  let sum = 0;
  for (const q of qs) {
    const v = r.answers[q.id];
    if (v == null || v === "") return null;
    sum += q.type === "count" ? v * q.pts : q.options[v];
  }
  return Math.round(sum * 100) / 100;
}
function scoring(e) {
  return e.questions.some(
    (q) => q.pts || Object.values(q.options || {}).some(Boolean),
  );
}
function signature(e) {
  const str = JSON.stringify([
    e.symmetry,
    e.questions.map((q) => [
      q.id,
      q.phase,
      q.type,
      q.label,
      Object.keys(q.options || {}),
      q.anchors,
    ]),
  ]);
  let h = 2166136261;
  for (let c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}
function formQuestions(a, pick) {
  return ["auto", "teleop", "end", "post"]
    .map(
      (phase, i) =>
        `<h3>${["Autonomous", "Teleop", "Endgame", "Post-match"][i]}</h3><div class=taps>${x.questions
          .filter((z) => z.phase === phase)
          .map((z) => {
            if (z.type === "count") {
              const j = counts(x).indexOf(z);
              return `<div><button type=button onclick="step(${j},1)">+ ${esc(z.label)}</button><div class=row><button type=button onclick="step(${j},-1)">−</button><input type=number min=0 step=1 placeholder="—" aria-label="${esc(z.label)}" id=m${j} value="${esc(a.answers?.[z.id])}"></div></div>`;
            }
            return `<label>${esc(z.label)}<select id="answer-${esc(z.id)}">${opt("", "Unknown") + (z.type === "choice" ? Object.keys(z.options).map((v) => opt(v, v, a.answers?.[z.id])) : z.anchors.map((v, k) => opt(k + 1, k + 1 + " · " + v, a.answers?.[z.id]))).join("")}</select></label>`;
          })
          .join(
            "",
          )}</div>${phase === "auto" ? field + '<small>Always start with your alliance wall on the left. Circle = start, square = finish.</small><p><button onclick="path.pop();paint([path]);changed()">Undo stroke</button> <button onclick="path=[];paint([]);changed()">Clear route</button></p>' : ""}`,
    )
    .join("");
}
function readAnswers() {
  return Object.fromEntries(
    x.questions.map((z) => {
      const v = $(
        z.type === "count" ? "m" + counts(x).indexOf(z) : "answer-" + z.id,
      ).value;
      return [z.id, v === "" ? null : z.type === "choice" ? v : +v];
    }),
  );
}
function fieldSettings() {
  return `<label>Field symmetry<select id=symmetry>${opt("mirror", "Mirror left to right", x.symmetry) + opt("rotate", "Rotate 180°", x.symmetry)}</select></label><label>Scout roster, one name per line<textarea id=roster>${esc((x.roster || []).join("\n"))}</textarea></label>
 <small>Each row is one question. Zero excludes it from scoring. Use the JSON editor to add or remove questions before scouting.</small>
 ${counts(x)
   .map(
     (q, i) =>
       `<label>${esc(q.phase + " · " + q.label)}<input id=w${i} type=number min=0 step=any value="${q.pts}"></label>`,
   )
   .join("")}
 <details><summary>Question editor</summary><textarea id=schema rows=12 style="width:100%">${esc(JSON.stringify(x.questions, null, 2))}</textarea><button onclick="applySchema()">Apply questions</button></details>`;
}
function applySchema() {
  try {
    if (Object.keys(x.reports).length)
      throw Error("Use a new event to change the questions");
    const questions = JSON.parse($("schema").value);
    checkQuestions(questions);
    x.questions = questions;
    save();
  } catch (e) {
    say(e.message);
  }
}
function checkQuestions(qs) {
  if (
    !Array.isArray(qs) ||
    !qs.length ||
    new Set(qs.map((q) => q.id)).size !== qs.length ||
    !qs.some((q) => q.id === "endgame" && q.type === "choice") ||
    !qs.some((q) => q.type === "count")
  )
    throw Error("Need unique IDs, a counter and an endgame choice");
  for (let z of qs) {
    if (
      !/^[A-Za-z]\w{0,30}$/.test(z.id) ||
      typeof z.label !== "string" ||
      !["auto", "teleop", "end", "post"].includes(z.phase) ||
      !["count", "choice", "rating"].includes(z.type)
    )
      throw Error("Check question ID, label, type and phase");
    if (
      (z.type === "count" && (!Number.isFinite(z.pts) || z.pts < 0)) ||
      (z.type === "choice" &&
        (!z.options ||
          !Object.keys(z.options).length ||
          !Object.values(z.options).every(
            (v) => Number.isFinite(v) && v >= 0,
          ))) ||
      (z.type === "rating" && !Array.isArray(z.anchors))
    )
      throw Error("Invalid scoring or rating settings");
  }
}
