function save(next = x) {
  normalize(next);
  const advance = queue && editing,
    after = editorArgs?.[1];
  const id = revision,
    pos = position(),
    wasEditing = editing,
    changing = x.key !== next.key;
  saveCount++;let tx = db.transaction("events", "readwrite");
  tx.objectStore("events").put(next);
  tx.oncomplete = () => {saveCount--;if(changing){if(room?.event!==next.key)room=null;if(feed?.event!==next.key)feed=null}if(room)room.retry=0;
    if (id !== revision && !changing) return;
    x = next;
    localStorage.gryphon6Key = x.key;
    say("Saved on this device");
    if (changing) {
      onlyHome = false;
      sort = scoring(x) ? "points" : "rank";
      dir = sort === "points" ? -1 : 1;
      list = "Primary";
      overlay = [];
      go(5);
    } else if (wasEditing) {
      closeEditor();
      if (advance) nextMatch(after);
    } else {
      go(page);
      restore(pos);
      checkpoint();
    }
  };
  tx.onabort = () => {saveCount--;
    alert("Could not save. Check available storage and export a copy.");
    say("Save failed. Export before leaving.");
  };
}
// No native form navigation, even if a submit handler fails.
document.addEventListener("submit", (e) => e.preventDefault(), true);
let req = indexedDB.open("gryphon5549-v6", 1);
req.onupgradeneeded = () =>
  req.result.createObjectStore("events", { keyPath: "key" });
req.onerror = () => alert("Enable browser storage to use Gryphon.");
req.onsuccess = () => {
  globalThis.navigator?.storage?.persist?.().catch(() => {});
  db = req.result;
  load(localStorage.gryphon6Key || config.start, true);
};
function load(k, initial = false) {
  if(k!==room?.event)room=null;if(k!==feed?.event)feed=null;db.transaction("events").objectStore("events").get(k).onsuccess = (e) => {
    x = e.target.result || (k === config.demo ? demo() : blank(k));
    normalize(x);
    onlyHome = false;
    sort = scoring(x) ? "points" : "rank";
    dir = sort === "points" ? -1 : 1;
    localStorage.gryphon6Key = k;
    overlay = [];
    list = "Primary";
    if (!initial || !reopen()) go(page);
  };
}
function validate(y) {
  upgrade(y);
  checkQuestions(y.questions);
  if (typeof y.key !== "string" || (y.key === "2027-demo" && y.tba))
    throw Error("Invalid key");
  const check = (v) => {
      if (!v) throw Error("Invalid event data");
    },
    num = (n) => /^[1-9]\d{0,5}$/.test(String(n)),
    pic = (p) => !p || /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p);
  check(
    /^\d{4}[a-z-][a-z0-9_-]*$/.test(y.key) &&
      pic(y.field) &&
      Array.isArray(y.types) &&
      ["rotate", "mirror"].includes(y.symmetry),
  );
  for (let n of Object.keys(y.teams))
    check(
      num(n) &&
        typeof y.teams[n].name === "string" &&
        (y.teams[n].rank == null || num(y.teams[n].rank)),
    );
  for (let m of y.schedule)
    check(
      num(m.q) &&
        Array.isArray(m.teams) &&
        m.teams.every((n) => num(n) && y.teams[n]),
    );
  for (let [k, r] of Object.entries(y.reports))
    check(
      num(r.q) &&
        num(r.n) &&
        y.teams[r.n] &&
        k === r.q + "-" + r.n &&
        r.answers &&
        y.questions.every((z) => {
          const v = r.answers[z.id];
          return (
            v == null ||
            v === "" ||
            (z.type === "choice"
              ? Object.hasOwn(z.options, v)
              : Number.isSafeInteger(v) && v >= 0)
          );
        }) &&
        Array.isArray(r.strokes) &&
        r.strokes.every(
          (line) =>
            Array.isArray(line) &&
            line.every(
              (p) =>
                Array.isArray(p) &&
                p.length === 2 &&
                p.every((v) => Number.isFinite(v) && v >= 0 && v <= 1),
            ),
        ),
    );
  for (let [n, p] of Object.entries(y.pit))
    check(num(n) && y.teams[n] && pic(p.photo));
  check(y.lists.Primary && Array.isArray(y.schedule));
  for (const r of [...Object.values(y.reports), ...Object.values(y.pit)])
    check(
      r.updatedAt == null ||
        (Number.isSafeInteger(r.updatedAt) && r.updatedAt >= 0),
    );
  for (const m of y.schedule)
    check(
      Number.isSafeInteger(m.q) &&
        m.teams.length === 6 &&
        new Set(m.teams.map(String)).size === 6,
    );
}
function merge(old, y) {
  validate(y);
  if (!old) return normalize(structuredClone(y));
  upgrade(old);
  if (
    old.key !== y.key ||
    (!y.tba &&
      signature(old) !== signature(y) &&
      Object.keys(old.reports).length)
  )
    throw Error("Event or metrics mismatch");
  let z = structuredClone(old);
  z.teams = y.tba ? { ...old.teams, ...y.teams } : { ...y.teams, ...old.teams };
  if ((y.tba && y.schedule.length) || !old.schedule.length)
    z.schedule = y.schedule;
  if (y.rankColumns && (y.tba || !old.rankColumns))
    z.rankColumns = y.rankColumns;
  if (y.tba) {
    z.mediaWarning = !!y.mediaWarning;
    for (const n of Object.keys(y.teams)) {
      if (!y.teams[n].robotPhoto && old.teams[n]?.robotPhoto)
        z.teams[n].robotPhoto = old.teams[n].robotPhoto;
    }
  }
  if (y.refreshed) z.refreshed = y.refreshed;
  if (!y.tba) {
    if (!Object.keys(old.reports).length) {
      z.questions = y.questions;
      z.types = y.types;
      z.roster = y.roster;
      z.symmetry = y.symmetry;
    }
    z.field ||= y.field;
    let conflicts = [];
    for (let k of ["reports", "pit"])
      for (let [id, r] of Object.entries(y[k])) {
        const prev = z[k][id];
        z[k][id] = resolveRecord(prev, r, conflicts, k + " " + id);
        if (k === "pit" && prev?.photo && r.photo === undefined)
          z[k][id].photo = prev.photo;
      }
    if (conflicts.length)
      alert(
        "Equal timestamps. Kept local versions. Review conflicts in the source file: " +
          conflicts.join(", "),
      );
  }
  return normalize(z);
}
