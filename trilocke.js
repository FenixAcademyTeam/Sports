// Fénix Academy — TriLocke: gráfica de puntos por día + tarjetas de jugador
// Los datos viven en el bloque <script id="trilocke-data"> de index.html.
(() => {
  const root = document.getElementById("tl-chart");
  const dataEl = document.getElementById("trilocke-data");
  const cards = document.getElementById("tl-players");
  if (!root || !dataEl || !cards) return;
  let data;
  try { data = JSON.parse(dataEl.textContent); } catch (e) { return; }

  const players = data.players;
  const played = Math.max(...players.map((p) => p.points.length));
  const total = Math.max(data.total_days || played, played, 2);
  const last = (p) => p.points[p.points.length - 1];
  const niceStep = (r) => [1, 2, 5, 10, 20, 25, 50, 100].find((s) => s >= r) || 200;

  const dayEl = document.querySelector(".tourney-day strong");
  if (dayEl) dayEl.textContent = `${played}/${total}`;

  const SKULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C7.6 2 4 5.4 4 9.6c0 2.4 1.1 4.4 3 5.7V19a1 1 0 0 0 1 1h1.5v-2h1v2h3v-2h1v2H16a1 1 0 0 0 1-1v-3.7c1.9-1.3 3-3.3 3-5.7C20 5.4 16.4 2 12 2Zm-3.5 11a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm7 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" fill="currentColor"/></svg>';
  const MEDAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="6" fill="currentColor"/><path d="M8 14.5 6 22l6-3 6 3-2-7.5Z" fill="currentColor" opacity=".6"/></svg>';

  // ---- Leyenda y tarjetas (activos primero, ordenados por puntos; los drop al final)
  const sorted = [...players].sort((a, b) => (a.status === "drop") - (b.status === "drop") || last(b) - last(a));
  document.getElementById("tl-legend").innerHTML = players
    .map((p) => `<span style="--pc:var(${p.color})">${p.name}</span>`).join("");
  cards.innerHTML = sorted.map((p) => {
    const drop = p.status === "drop";
    const win = drop
      ? `<div class="tl-win"><b class="tl-drop">DROP</b><small>fuera del torneo</small></div>`
      : `<div class="tl-win"><b>${p.win}%</b><small>prob. de victoria</small><div class="tl-bar"><i style="width:${p.win}%"></i></div></div>`;
    return `<div class="tl-player${drop ? " is-drop" : ""}" style="--pc:var(${p.color})">
      <div class="tl-p-head"><span class="tl-name">${p.name}</span><span class="tl-score"><b>${last(p)}</b><small>pts</small></span></div>
      ${win}
      <ul class="tl-stats">
        <li title="Vidas perdidas">${SKULL}<strong>${p.lives}</strong><small>vidas perdidas</small></li>
        <li title="Medallas">${MEDAL}<strong>${p.medals}</strong><small>medallas</small></li>
      </ul>
    </div>`;
  }).join("");

  // ---- Gráfica
  let L = null;
  function draw() {
    const W = Math.max(300, root.clientWidth), H = W < 520 ? 250 : 300;
    const m = { l: 40, r: 46, t: 14, b: 30 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
    const all = players.flatMap((p) => p.points);
    let lo = Math.min(0, ...all), hi = Math.max(0, ...all);
    const st = niceStep((hi - lo) / 5);
    lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
    const X = (i) => m.l + (iw * i) / (total - 1);
    const Y = (v) => m.t + ih * (1 - (v - lo) / (hi - lo));
    L = { W, m, iw, X };

    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Historial de puntos por día del TriLocke">`;
    if (played < total) s += `<rect class="tl-future" x="${X(played - 1)}" y="${m.t}" width="${X(total - 1) - X(played - 1)}" height="${ih}"/>`;
    for (let v = lo; v <= hi; v += st)
      s += `<line class="${v === 0 ? "tl-zero" : "tl-grid"}" x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
    for (let i = 0; i < total; i++)
      s += `<text class="tl-day${i < played ? "" : " is-future"}" x="${X(i)}" y="${H - 8}" text-anchor="middle">${i + 1}</text>`;
    players.forEach((p) => {
      const n = p.points.length - 1, lx = X(n), ly = Y(p.points[n]);
      s += `<g style="--pc:var(${p.color})"><polyline class="tl-line" points="${p.points.map((v, i) => X(i) + "," + Y(v)).join(" ")}"/>`;
      p.points.slice(0, n).forEach((v, i) => (s += `<circle class="tl-dot" cx="${X(i)}" cy="${Y(v)}" r="3.5"/>`));
      s += p.status === "drop"
        ? `<path class="tl-x" d="M${lx - 6} ${ly - 6}L${lx + 6} ${ly + 6}M${lx + 6} ${ly - 6}L${lx - 6} ${ly + 6}"/>`
        : `<circle class="tl-dot is-last" cx="${lx}" cy="${ly}" r="6"/>`;
      s += `<text class="tl-val" x="${lx + 11}" y="${ly + 5}">${p.points[n]}</text></g>`;
    });
    s += `<line class="tl-guide" y1="${m.t}" y2="${H - m.b}" x1="0" x2="0"/></svg><div class="tl-tip"></div>`;
    root.innerHTML = s;
  }

  const hover = (e) => {
    if (!L) return;
    const guide = root.querySelector(".tl-guide"), tip = root.querySelector(".tl-tip");
    const x = e.clientX - root.getBoundingClientRect().left;
    const i = Math.max(0, Math.min(played - 1, Math.round(((x - L.m.l) / L.iw) * (total - 1))));
    const gx = L.X(i);
    guide.setAttribute("x1", gx); guide.setAttribute("x2", gx); guide.classList.add("on");
    const rows = players.filter((p) => p.points[i] !== undefined).sort((a, b) => b.points[i] - a.points[i])
      .map((p) => `<div style="--pc:var(${p.color})"><i></i>${p.name}<b>${p.points[i]}</b></div>`).join("");
    tip.innerHTML = `<strong>Día ${i + 1}</strong>${rows}`;
    tip.style.left = (gx > L.W - 170 ? gx - 160 : gx + 14) + "px";
    tip.classList.add("on");
  };
  const leave = () => root.querySelectorAll(".tl-guide,.tl-tip").forEach((el) => el.classList.remove("on"));
  root.addEventListener("pointermove", hover);
  root.addEventListener("pointerdown", hover);
  root.addEventListener("pointerleave", leave);

  draw();
  let w = root.clientWidth;
  new ResizeObserver(() => { if (root.clientWidth !== w) { w = root.clientWidth; draw(); } }).observe(root);
})();
