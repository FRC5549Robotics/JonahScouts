let fieldImage = null;
const six = ["#ff6868", "#ffad62", "#ff99dd", "#72caff", "#5df4e2", "#9a99ff"];
function transform([a, b], blue, sym = x.symmetry) {
  return blue ? [1 - a, sym === "rotate" ? 1 - b : b] : [a, b];
}
function paint(lines, id = "field", both = false) {
  const c = $(id),
    g = c.getContext("2d");
  function render(img) {
    g.fillStyle = "#151515";
    g.fillRect(0, 0, 1000, 500);
    if (img) g.drawImage(img, 0, 0, 1000, 500);
    else {
      g.strokeStyle = "#404040";
      for (let i = 0; i < 1000; i += 50)
        for (let j = 0; j < 500; j += 50) g.strokeRect(i, j, 50, 50);
      g.fillStyle = both ? "#b82c4444" : "#74b80044";
      g.fillRect(0, 0, 140, 500);
      g.fillStyle = both ? "#2455ee55" : "#7774";
      g.fillRect(860, 0, 140, 500);
    }
    lines.forEach((strokes, i) => {
      if (!strokes) return;
      g.lineWidth = 7;
      g.lineJoin = "round";
      g.lineCap = "round";
      g.strokeStyle = g.fillStyle = both ? six[i] : colors[i];
      for (const segment of strokes) {
        if (!segment.length) continue;
        const pts = segment.map((p) => transform(p, both && i >= 3));
        g.beginPath();
        pts.forEach(([a, b]) => g.lineTo(a * 1000, b * 500));
        g.stroke();
        g.beginPath();
        g.arc(pts[0][0] * 1000, pts[0][1] * 500, 11, 0, 7);
        g.fill();
        const [a, b] = pts.at(-1);
        g.strokeRect(a * 1000 - 8, b * 500 - 8, 16, 16);
      }
    });
  }
  if (!x.field) return render();
  if (!fieldImage || fieldImage.src !== x.field) {
    fieldImage = new Image();
    fieldImage.src = x.field;
  }
  if (fieldImage.complete && fieldImage.naturalWidth) return render(fieldImage);
  c.pending = () => render(fieldImage);
  fieldImage.addEventListener(
    "load",
    () => {
      if (c.pending) {
        c.pending();
        c.pending = null;
      }
    },
    { once: true },
  );
  render();
}
function draw() {
  const c = $("field");
  paint([path]);
  const stop = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };
  function point(e) {
    const r = c.getBoundingClientRect(),
      p = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(
        (v) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000,
      );
    const seg = path.at(-1),
      last = seg.at(-1);
    if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.004) return;
    seg.push(p);
    paint([path]);
  }
  c.onclick = c.ondblclick = c.oncontextmenu = stop;
  c.onpointerdown = (e) => {
    stop(e);
    if (stroke !== null || e.button !== 0) return;
    stroke = e.pointerId;
    c.setPointerCapture(stroke);
    path.push([]);
    point(e);
    changed();
  };
  c.onpointermove = (e) => {
    if (stroke === e.pointerId) {
      stop(e);
      point(e);
    }
  };
  c.onpointerup =
    c.onpointercancel =
    c.onlostpointercapture =
      (e) => {
        if (stroke !== e.pointerId) return;
        stop(e);
        stroke = null;
        checkpoint();
      };
}
function preview(q, current = true) {
  const m = x.schedule.find((a) => a.q == q);
  if (!m) return;
  revision++;previewState={q,current};
  const earlier = m.teams.map((n) => reports(n).filter((r) => r.q < m.q));
  const rows = m.teams.map((n, i) =>
    current
      ? x.reports[m.q + "-" + n]
      : earlier[i].filter((r) => r.strokes?.length && !r.legacy).at(-1),
  );
  const predictions = earlier.map((a) => performance(a).points);
  $("view").innerHTML =
    `<button onclick="go(page)">← Back</button><h1>Q${m.q} · Match strategy</h1>
 <div class=row><button class="${current ? "blue" : ""}" onclick="preview(${m.q})">This match</button><button class="${current ? "" : "blue"}" onclick="preview(${m.q},false)">Previous autos</button></div>
 <section><small>RED LEFT · BLUE RIGHT · ${esc(x.symmetry)} · Crossings require timing checks.</small>
 <canvas id=combined width=1000 height=500></canvas>
 <div class=grid>${["Red", "Blue"]
   .map((name, j) => {
     const side = predictions.slice(j * 3, j * 3 + 3);
     return `<div><h2>${name} · ${fmt([m.red, m.blue][j] < 0 ? null : [m.red, m.blue][j])} official</h2><small>Earlier estimate ${side.every(Number.isFinite) ? Math.round(side.reduce((a, b) => a + b, 0)) : "—"} · Scouting Δ ${audit(m, j)}</small>
 ${m.teams
   .slice(3 * j, 3 * j + 3)
   .map((n, k) => {
     const i = j * 3 + k,
       r = rows[i];
     return (
       photo(n) +
       `<p><b style="color:${six[i]};background:black;padding:5px">${n}</b> ${esc(x.teams[n].name)}<br>${r?.legacy ? "Old orientation · redraw" : r?.strokes?.length ? "Auto Q" + r.q : "No path"} · ${current ? (r ? fmt(points(r), " pts") : "Unscouted") : fmt(predictions[i], " predicted pts")}</p>`
     );
   })
   .join("")}</div>`;
   })
   .join("")}</div></section>`;
  paint(
    rows.map((r) => (r?.legacy ? null : r?.strokes)),
    "combined",
    true,
  );
  window.scrollTo(0, 0);
}
