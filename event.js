function photo(n, large = false) {
  const p = x.pit[n]?.photo,
    local = typeof p === "string" && p.startsWith("data:image/jpeg;base64,");
  const src = local ? p : safePhoto(x.teams[n]?.robotPhoto);
  const tba =
    "https://www.thebluealliance.com/team/" +
    Number(n) +
    "/" +
    Number(x.key.slice(0, 4));
  return `<figure class="robotPic ${large ? "large" : ""}">${src ? `<a href="${local ? "#" : tba}" ${local ? 'onclick="return false"' : 'target="_blank" rel="noopener noreferrer"'}><img src="${esc(src)}" loading="lazy" referrerpolicy="no-referrer" alt="Team ${Number(n)} robot" onerror="this.parentElement.hidden=true;this.closest('figure').classList.add('unavailable')"></a><figcaption>${local ? "Pit photo" : "The Blue Alliance"}</figcaption>` : ""}<a class="missing ${src ? "fallback" : ""}" target="_blank" rel="noopener noreferrer" href="${tba}">View team ${Number(n)} on TBA ↗</a></figure>`;
}
function filterPits() {
  const k = $("pitSearch").value.trim().toLowerCase();
  let count = 0;
  document.querySelectorAll("#pitGrid article").forEach((el) => {
    const n = el.dataset.number;
    el.hidden =
      !(n + " " + x.teams[n].name + " " + (x.pit[n]?.type || ""))
        .toLowerCase()
        .includes(k) ||
      ($("pitPending").checked && !!x.pit[n]);
    if (!el.hidden) count++;
  });
  $("pitCount").textContent = count + (count === 1 ? " team" : " teams");
}
function pits() {
  $("view").innerHTML =
    `<div class=row><h1>Pit scouting</h1><b class=end>${Object.keys(x.pit).length} / ${ids().length} complete</b></div>
 <div class="row tools"><input id=pitSearch placeholder="Team, nickname or type" aria-label="Find a robot" oninput="filterPits()"><label><input type=checkbox id=pitPending onchange="filterPits()"> Pending only</label><small id=pitCount class=end>${ids().length} teams</small></div>
 <div class=grid id=pitGrid>${ids()
   .map(
     (
       n,
     ) => `<article data-number="${n}">${photo(n)}<h2>${link(n)} ${esc(x.teams[n].name)}</h2><small>${esc([x.teams[n].city, x.teams[n].state].filter(Boolean).join(", "))}</small>
 <p>${esc(x.pit[n]?.type)} ${esc(x.pit[n]?.drive)}</p><div class=row>${badge(n)}<button class=end onclick="record(${n},0,true)">${x.pit[n] ? "Edit" : "Scout"}</button></div></article>`,
   )
   .join("")}</div>`;
}
function importTools() {
  const demo = x.key === config.demo;
  const pics = ids().filter((n) => safePhoto(x.teams[n].robotPhoto)).length;
  return `<section class=importPanel><div class=row><h2>Import from The Blue Alliance</h2><a class=end href="https://www.thebluealliance.com/account" target="_blank" rel="noopener noreferrer">Get a read key ↗</a></div>
 <p>Use the code at the end of the event URL, or paste the full TBA event link. Automatic refresh starts after a successful import.</p>
 <div class=grid><label>Event key or link<input id=eventKey value="${demo ? "" : esc(x.key)}" placeholder="2026new" autocapitalize=none spellcheck=false></label><label>Read key · cleared on reload<input type=password autocomplete=off id=readKey placeholder="${token ? "Key available in this tab" : "Paste your TBA read key"}"></label></div>
 <div class=row><button id=fetchBtn class=blue onclick="fetchEvent()">Import / refresh</button><button onclick="openChesapeake()">Try Chesapeake 2026</button><button onclick="openNewton()">Try Newton without a key</button>${token ? '<button onclick="token=String();feed=null;setup();statusLive()">Forget key</button>' : ""}</div>
 <p role=status id=eventStatus>${demo ? "Practice data is active. Import an event to start scouting." : esc(x.key) + " · " + ids().length + " teams · " + x.schedule.length + " qualifications · " + pics + " photo links" + (x.refreshed ? " · Updated " + new Date(x.refreshed).toLocaleString() : "") + (x.mediaWarning ? " · Photo lookup unavailable. Refresh to retry." : "")}</p>
 ${demo ? "" : '<div class=row><button onclick="go(1)">Open matches</button><button onclick="go(2)">View robots</button><button onclick="download(true)">Export for scouts</button></div>'}</section>`;
}
let token = "";
async function fetchEvent() {
  const status = $("eventStatus"),
    btn = $("fetchBtn");
  const key = $("eventKey")
    .value.trim()
    .replace(/^https?:\/\/(?:www\.)?thebluealliance\.com\/event\//i, "")
    .split(/[/?#]/)[0]
    .toLowerCase();
  token = $("readKey").value.trim() || token;
  $("readKey").value = "";
  btn.disabled = true;
  status.textContent = "Looking up teams, schedule, rankings and robot photos…";
  try {
    const y = await eventData(key, token);
    if (status.isConnected) importData(y,true);
  } catch (e) {
    status.textContent = e.message.includes("401")
      ? "TBA rejected the key. Paste an active Read API key."
      : e.message.includes("404")
        ? "Event unavailable. Check the year and event code."
        : e instanceof TypeError
          ? "Could not reach TBA. Check your connection, or use an event JSON file."
          : e.message;
  } finally {
    btn.disabled = false;
  }
}

async function openChesapeake() {
  try {
    const y = $("chesapeake")
      ? JSON.parse($("chesapeake").textContent)
      : await (await fetch("events/2026chcmp.json")).json();
    importData(y);
  } catch (e) {
    say(e.message);
  }
}
async function openNewton() {
  try {
    const data = $("practiceData")
      ? JSON.parse($("practiceData").textContent)
      : await (await fetch("events/2026new.json")).json();
    importData(data);
  } catch (e) {
    say(e.message);
  }
}
function importData(y,live=false) {
  validate(y);
  const id = revision;
  db.transaction("events").objectStore("events").get(y.key).onsuccess = (e) => {
    if (id !== revision) return;
    try {
      const z = merge(e.target.result, y);
      delete z.tba;
      overlay = [];
      list = "Primary";
      if (y.tba) {
        standingsMode = "official";
        officialSort = 0;
        officialAscending = true;
      }
      if(live){startFeed(z.key);if(room&&!room.host)room=null}else if(y.tba)feed=null;save(z);
    } catch (err) {
      say(err.message);
    }
  };
}
