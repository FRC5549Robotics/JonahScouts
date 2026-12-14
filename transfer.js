const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function packPath(strokes) {
  return strokes
    .map((s) => {
      const size = Math.min(16, s.length);
      return Array.from({ length: size }, (_, i) =>
        s[size === 1 ? 0 : Math.round((i * (s.length - 1)) / (size - 1))]
          .map((v) => alphabet[Math.round(63 * v)])
          .join(""),
      ).join("");
    })
    .join(".");
}
function unpackPath(str) {
  if (!str) return [];
  return str.split(".").map((line) => {
    if (line.length % 2 || !/^[A-Za-z0-9_-]+$/.test(line))
      throw Error("Invalid route");
    return line
      .match(/../g)
      .map((pair) => [...pair].map((c) => alphabet.indexOf(c) / 63));
  });
}
function compactRow(r) {
  return [
    r.q,
    +r.n,
    r.by,
    r.editedBy || "",
    r.updatedAt || 0,
    r.notes || "",
    packPath(r.strokes),
    r.legacy ? 1 : 0,
    x.questions.map((z) => {
      const v = r.answers[z.id];
      return v == null || v === ""
        ? -1
        : z.type === "choice"
          ? Object.keys(z.options).indexOf(v)
          : v;
    }),
  ];
}
function packet(rows) {
  return JSON.stringify(["G6", x.key, signature(x), rows.map(compactRow)]);
}
function unpack(text) {
  const [version, key, hash, rows] = JSON.parse(text);
  if (version !== "G6" || key !== x.key || hash !== signature(x))
    throw Error("Use the same event, questions and symmetry");
  if (!Array.isArray(rows) || !rows.length || rows.length > 12)
    throw Error("Invalid batch");
  return rows.map(
    ([q, num, by, editedBy, updatedAt, notes, route, legacy, values]) => {
      const n = String(num),
        m = x.schedule.find((a) => a.q === q);
      if (
        !x.teams[n] ||
        !Number.isSafeInteger(q) ||
        q <= 0 ||
        (m && !m.teams.includes(n)) ||
        !Number.isSafeInteger(updatedAt) ||
        updatedAt < 0 ||
        ![by, editedBy, notes].every((a) => typeof a === "string") ||
        values.length !== x.questions.length
      )
        throw Error("Check schedule and report");
      const answers = Object.fromEntries(
        x.questions.map((z, i) => {
          const v = values[i];
          if (
            !Number.isSafeInteger(v) ||
            v < -1 ||
            (v !== -1 &&
              ((z.type === "choice" && v >= Object.keys(z.options).length) ||
                (z.type === "rating" && (v < 1 || v > z.anchors.length))))
          )
            throw Error("Check answers");
          return [
            z.id,
            v === -1
              ? null
              : z.type === "choice"
                ? Object.keys(z.options)[v]
                : v,
          ];
        }),
      );
      return {
        q,
        n,
        by,
        editedBy,
        updatedAt,
        notes,
        strokes: unpackPath(route),
        answers,
        compact: true,
        legacy: !!legacy,
      };
    },
  );
}
function batches(rows) {
  const pages = [];
  let current = [];
  for (const r of rows) {
    if (
      current.length &&
      (current.length >= 6 ||
        new TextEncoder().encode(packet([...current, r])).length > 700)
    ) {
      pages.push(current);
      current = [];
    }
    current.push(r);
  }
  if (current.length) pages.push(current);
  return pages;
}
let pages = [],
  lastRead = "",
  busy = false,
  received = 0;
function sentKey(r) {
  return ["sent6", x.key, signature(x), r.q, r.n, r.updatedAt || 0].join(":");
}
function shareReports(all = false) {
  const rows = Object.values(x.reports)
    .filter((r) => all || !localStorage[sentKey(r)])
    .sort((a, b) => a.q - b.q);
  if (!rows.length)
    return pop(
      '<h2>No unsent reports</h2><button onclick="shareReports(true)">Resend all</button>',
    );
  pages = batches(rows);
  displayPage(0);
}
function showQR(q, n) {
  pages = [[x.reports[q + "-" + n]]];
  displayPage(0);
}
function acknowledge(i) {
  for (const r of pages[i]) localStorage[sentKey(r)] = "1";
  if (i + 1 < pages.length) displayPage(i + 1);
  else stopScan();
}
function displayPage(i) {
  const rows = pages[i];
  pop(`<h2>Batch ${i + 1} / ${pages.length}</h2><small>${rows.map((r) => "Q" + r.q + " · " + r.n).join(" / ")}</small><canvas id=code></canvas>
 <button class=blue onclick="acknowledge(${i})">Received · ${i + 1 === pages.length ? "Done" : "Next"}</button> <button onclick="shareReports(true)">Resend all</button>
 <small>Mark received only after the laptop confirms. QR simplifies paths. JSON retains every point.</small>`);
  try {
    const code = Encoder.create(packet(rows), {
      errorCorrectionLevel: "M",
    }).modules;
    const c = $("code");
    c.width = c.height = (code.size + 8) * 6;
    const g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "black";
    code.data.forEach((v, i) => {
      if (v)
        g.fillRect(
          ((i % code.size) + 4) * 6,
          (Math.floor(i / code.size) + 4) * 6,
          6,
          6,
        );
    });
  } catch {
    $("dialog").innerHTML =
      '<button onclick="stopScan()">Close</button><p>Report too large. Export JSON.</p>';
  }
}
function acceptCode(text) {
  if (busy || text === lastRead) return;
  try {
    const rows = unpack(text),
      next = structuredClone(x),
      ties = [];
    let count = 0;
    for (const r of rows) {
      const k = r.q + "-" + r.n,
        old = next.reports[k];
      next.reports[k] = resolveRecord(old, r, ties, k);
      if (next.reports[k] !== old) count++;
    }
    const status = $("scanStatus");
    busy = true;
    const tx = db.transaction("events", "readwrite");
    saveCount++;tx.objectStore("events").put(next);
    tx.oncomplete = () => {saveCount--;if(room)room.retry=0;
      busy = false;
      lastRead = text;
      received += count;
      if (next.key === x.key) {
        x = next;
        if (page === 1 && !editing) matches();
      }
      status.textContent =
        received +
        " saved this session · " +
        rows
          .map(
            (r) =>
              "Q" +
              r.q +
              ": " +
              Object.values(next.reports).filter((a) => a.q === r.q).length +
              "/6",
          )
          .join(" · ") +
        (ties.length ? " Review ties " + ties.join(",") : "");
    };
    tx.onabort = () => {saveCount--;
      busy = false;
      status.textContent = "Storage failed. Scan again.";
    };
  } catch (e) {
    busy = false;
    $("scanStatus").textContent = e.message;
  }
}

function pop(content) {
  const d = $("dialog");
  d.innerHTML =
    '<button style="float:right" onclick="stopScan()">Close</button>' + content;
  if (!d.open) d.showModal();
  d.onclose = stopScan;
}
let camera = null,
  scanId = 0;
function stopScan() {
  scanId++;
  camera?.getTracks().forEach((t) => t.stop());
  camera = null;
  if ($("dialog").open) $("dialog").close();
}
function readFrame(source) {
  let w = source.videoWidth || source.width,
    h = source.videoHeight || source.height;
  if (!w || !h) return;
  let c = document.createElement("canvas"),
    ratio = Math.min(1, 1400 / Math.max(w, h));
  c.width = w * ratio;
  c.height = h * ratio;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(source, 0, 0, c.width, c.height);
  const data = jsQR(
    g.getImageData(0, 0, c.width, c.height).data,
    c.width,
    c.height,
    { inversionAttempts: "dontInvert" },
  );
  return data?.data;
}
async function scanFile(file) {
  if (!file) return;
  try {
    const image = await createImageBitmap(file),
      text = readFrame(image);
    image.close();
    if (text) acceptCode(text);
    else $("scanStatus").textContent = "No QR found. Try a clearer image.";
  } catch {
    $("scanStatus").textContent = "Could not read that image.";
  }
}
async function scan() {
  lastRead = "";
  received = 0;
  pop(
    '<h2>Scan report</h2><video id=video playsinline muted autoplay style="width:100%"></video><p id=scanStatus>Center one QR in the camera.</p><label>Or choose a QR screenshot<input type=file accept="image/*" onchange="scanFile(this.files[0])"></label>',
  );
  const id = ++scanId;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, facingMode: { ideal: "environment" } },
    });
    if (id !== scanId) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    camera = stream;
    const v = $("video");
    v.srcObject = stream;
    await v.play();
    function tick() {
      if (id !== scanId) return;
      const text = readFrame(v);
      if (text) acceptCode(text);
      if (id === scanId) setTimeout(tick, 250);
    }
    tick();
  } catch {
    if (id === scanId)
      $("scanStatus").textContent =
        "Camera unavailable. Allow camera access on HTTPS or choose a screenshot.";
  }
}
