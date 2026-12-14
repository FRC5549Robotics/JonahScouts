function members(l, t) {
  return Object.keys(l.tier)
    .filter((n) => l.tier[n] === t)
    .sort((a, b) => l.order[a] - l.order[b]);
}
function place(l, n, t, before = null) {
  n = String(n);
  if (!Object.hasOwn(l.tier, n) || String(before) === n) return;
  const from = l.tier[n],
    order = members(l, t).filter((k) => k !== n);
  const at = order.indexOf(String(before));
  order.splice(at < 0 ? order.length : at, 0, n);
  l.tier[n] = t;
  members(l, from).forEach((k, i) => (l.order[k] = i));
  order.forEach((k, i) => (l.order[k] = i));
}
function move(n, t, d = 0, before = null) {
  const l = x.lists[list];
  if (d) {
    const a = members(l, t),
      j = a.indexOf(String(n));
    if (j + d < 0 || j + d >= a.length) return;
    before = a[j + (d < 0 ? -1 : 2)];
  }
  if (t === 3 && l.tier[n] !== 3 && !reason(n, false)) {
    board();
    return;
  }
  place(l, n, t, before);
  save();
}
function reason(n, commit = true) {
  const l = x.lists[list],
    answer = prompt(
      "Why avoid team " + n + "? Include match numbers.",
      l.reason[n] || "",
    );
  if (answer === null) return false;
  l.reason[n] = answer.trim();
  if (commit) save();
  return true;
}
function newList() {
  let name = prompt("List name")?.trim();
  if (!name || name in x.lists) return;
  x.lists[name] = cleanList();
  list = name;
  save();
}
function board() {
  normalize(x);
  const l = x.lists[list];
  $("view").innerHTML =
    `<div class=row><h1>Picklist</h1><select class=end onchange="list=this.value;board();checkpoint()">${Object.keys(
      x.lists,
    )
      .map((k) => opt(k, k, list))
      .join("")}</select><button onclick="newList()">＋ New list</button></div>
 <p>Drag the grip to change tiers or priority. Drop above or below a card. Arrows and menus work too.</p>
 <div class="scroll lanes">${tiers
   .map(
     (t, i) =>
       `<div class=lane data-tier="${i}"><h3>${t} · ${members(l, i).length}</h3>${members(
         l,
         i,
       )
         .map((n, j) => {
           const a = stats(n);
           return `<article data-team="${n}"><div class=row><button class=grip aria-label="Drag team ${n}" onpointerdown="grab(event,${n})">⠿</button><b>${j + 1}. ${link(n)}</b></div>${esc(x.teams[n].name)}
 <p>${badge(n)}</p><small>${fmt(a.points)} pts · Driver ${fmt(a.driver)}<br>Auto ${fmt(a.auto, "%")} · ${a.count} reports</small>
 ${i === 3 ? `<button class=link onclick="reason(${n})">${esc(l.reason[n] || "Add reason")}</button>` : ""}
 <p><select aria-label="Tier for ${n}" style="width:100%" onchange="move(${n},+this.value)">${tiers.map((v, k) => opt(k, v, i)).join("")}</select></p>
 <button onclick="move(${n},${i},-1)">↑</button> <button onclick="move(${n},${i},1)">↓</button></article>`;
         })
         .join("")}</div>`,
   )
   .join("")}</div>`;
}
function grab(e, n) {
  if (e.button !== 0 || !e.isPrimary) return;
  e.preventDefault();
  const grip = e.currentTarget,
    box = grip.closest(".lanes"),
    id = e.pointerId;
  grip.setPointerCapture(id);
  const ghost = document.createElement("b");
  ghost.className = "ghost";
  ghost.textContent = "↕ " + n;
  document.body.append(ghost);
  let target = null,
    frame,
    px = e.clientX,
    py = e.clientY;
  function mark() {
    box
      .querySelectorAll(".drop,.above,.below")
      .forEach((a) => a.classList.remove("drop", "above", "below"));
  }
  function track() {
    const r = box.getBoundingClientRect();
    box.scrollLeft += px < r.left + 36 ? -12 : px > r.right - 36 ? 12 : 0;
    window.scrollBy(0, py < 60 ? -12 : py > innerHeight - 60 ? 12 : 0);
    ghost.style.left = px + 10 + "px";
    ghost.style.top = py + 10 + "px";
    mark();
    target = null;
    const hit = document.elementFromPoint(px, py),
      lane = hit?.closest(".lane"),
      card = hit?.closest("[data-team]");
    if (lane) {
      lane.classList.add("drop");
      let before = null;
      if (card) {
        const rect = card.getBoundingClientRect(),
          above = py < rect.top + rect.height / 2;
        card.classList.add(above ? "above" : "below");
        before = above
          ? card.dataset.team
          : card.nextElementSibling?.dataset.team;
      } else if (hit.closest("h3"))
        before = lane.querySelector("article")?.dataset.team;
      target = [+lane.dataset.tier, before];
    }
    frame = requestAnimationFrame(track);
  }
  grip.onpointermove = (a) => {
    px = a.clientX;
    py = a.clientY;
  };
  function finish(a) {
    cancelAnimationFrame(frame);
    if (a.type === "pointerup" && grip.isConnected) {
      px = a.clientX;
      py = a.clientY;
      track();
      cancelAnimationFrame(frame);
    }
    mark();
    ghost.remove();
    grip.onpointermove =
      grip.onpointerup =
      grip.onpointercancel =
      grip.onlostpointercapture =
        null;
    if (a.type === "pointerup" && target && grip.isConnected)
      move(n, target[0], 0, target[1]);
  }
  grip.onpointercancel = grip.onpointerup = grip.onlostpointercapture = finish;
  track();
}
