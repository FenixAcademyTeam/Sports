// Fénix Academy — equipos: lee un pokepaste (txt) y dibuja cada Pokémon con PokeAPI
(() => {
  const API = "https://pokeapi.co/api/v2/pokemon/";
  const ITEMS = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/";
  const TYPES = { normal:"Normal", fire:"Fuego", water:"Agua", grass:"Planta", electric:"Eléctrico", ice:"Hielo",
    fighting:"Lucha", poison:"Veneno", ground:"Tierra", flying:"Volador", psychic:"Psíquico", bug:"Bicho",
    rock:"Roca", ghost:"Fantasma", dragon:"Dragón", dark:"Siniestro", steel:"Acero", fairy:"Hada" };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const slug = (s) => s.toLowerCase().replace(/[.'’:]/g, "").replace("♀", "-f").replace("♂", "-m").trim().replace(/\s+/g, "-");

  // Formato Showdown: "Apodo (Especie) (M) @ Objeto", "Ability:", "Nature", "- Ataque"
  function parse(text) {
    return text.replace(/\r/g, "").split(/\n\s*\n/).map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//"));
      if (!lines.length) return null;
      const [left, item] = lines[0].split(" @ ");
      const head = left.trim().replace(/\s*\((M|F)\)\s*$/, "");
      const p = head.match(/^(.*)\(([^()]+)\)\s*$/);
      const mon = { species: (p ? p[2] : head).trim(), item: (item || "").trim(), moves: [] };
      lines.slice(1).forEach((l) => {
        if (l.startsWith("- ")) mon.moves.push(l.slice(2).trim());
        else if (/^Ability:/i.test(l)) mon.ability = l.split(":")[1].trim();
        else if (/^[A-Za-z]+ Nature$/i.test(l)) mon.nature = l.replace(/ Nature$/i, "");
      });
      return mon;
    }).filter(Boolean);
  }

  // Intenta primero la forma Mega (si el objeto es su megapiedra), luego la especie base
  function megaSlug(m) {
    const base = slug(m.species), it = m.item.toLowerCase();
    const mm = it.match(/^(.+?)ite(?: ([xy]))?$/);
    return mm && it !== "eviolite" && slug(mm[1]) === base ? base + "-mega" + (mm[2] ? "-" + mm[2] : "") : null;
  }
  function formSlugs(m) {
    const base = slug(m.species);
    const out = [];
    if (megaSlug(m)) out.push(megaSlug(m));
    out.push(base);
    if (base.includes("-")) out.push(base.split("-")[0]);
    return out;
  }

  async function getMon(slugs) {
    for (const s of slugs) {
      try { const c = localStorage.getItem("fx:" + s); if (c) return JSON.parse(c); } catch (e) {}
      try {
        const r = await fetch(API + s);
        if (!r.ok) continue;
        const j = await r.json();
        const d = {
          img: (j.sprites.other && j.sprites.other["official-artwork"].front_default) || j.sprites.front_default,
          types: j.types.map((t) => t.type.name),
        };
        try { localStorage.setItem("fx:" + s, JSON.stringify(d)); } catch (e) {}
        return d;
      } catch (e) {}
    }
    return null;
  }

  function card(m, d) {
    const types = (d && d.types) || [];
    const art = d && d.img ? `<img src="${esc(d.img)}" alt="${esc(m.species)}" loading="lazy">` : `<span class="mon-fallback">?</span>`;
    const item = m.item ? `<span class="mon-item"><img src="${ITEMS + slug(m.item)}.png" alt="" loading="lazy" onerror="this.remove()"><span>${esc(m.item)}</span></span>` : "";
    const sub = [m.ability, m.nature].filter(Boolean).map(esc).join(" · ");
    return `<div class="mon-card ${types[0] ? "type-" + types[0] : ""}">
      <div class="mon-art">${art}</div>
      <h3 class="mon-name">${esc(m.species)}</h3>
      <div class="mon-types">${types.map((t) => `<span class="type-pill type-${t}">${TYPES[t] || t}</span>`).join("")}</div>
      ${item}${sub ? `<p class="mon-sub">${sub}</p>` : ""}
      ${m.moves.length ? `<ul class="mon-moves">${m.moves.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    </div>`;
  }

  // Vista previa: seis paneles con el arte de cada Pokémon (se ve con el equipo cerrado)
  const MEGA = '<span class="tp-mega" title="Mega Evolución"><svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="tpg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#43e0c8"/><stop offset=".55" stop-color="#b48cff"/><stop offset="1" stop-color="#ff8fb8"/></linearGradient></defs><path d="M12 1.5C5.5 6 4.5 14.5 12 22.5c7.500-8 6.500-16.500 0-21Z" fill="url(#tpg)"/><path d="M12 6v11" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/></svg></span>';
  function preview(mons, data) {
    return '<div class="team-preview" aria-hidden="true">' + mons.map((m, i) => {
      const d = data[i] || {}, t = (d.types || [])[0];
      return `<div class="tp-slot${t ? " type-" + t : ""}">${d.img ? `<img src="${esc(d.img)}" alt="" loading="lazy">` : ""}${megaSlug(m) ? MEGA : ""}<span class="tp-name">${esc(m.species)}</span></div>`;
    }).join("") + "</div>";
  }

  document.querySelectorAll("[data-paste]").forEach(async (grid) => {
    try {
      const res = await fetch(grid.dataset.paste);
      if (!res.ok) throw new Error(res.status);
      const raw = await res.text();
      const mons = parse(raw);
      if (!mons.length) throw new Error("vacío");
      const data = await Promise.all(mons.map((m) => getMon(formSlugs(m))));
      grid.innerHTML = mons.map((m, i) => card(m, data[i])).join("");
      const head = grid.closest(".team-card").querySelector("summary");
      if (head && !head.querySelector(".team-preview")) head.insertAdjacentHTML("beforeend", preview(mons, data));
      const btn = grid.closest(".team-card").querySelector(".team-copy");
      if (btn && navigator.clipboard) {
        btn.hidden = false;
        btn.addEventListener("click", async () => {
          try { await navigator.clipboard.writeText(raw.replace(/^\/\/.*\n?/gm, "").trim()); btn.textContent = "Copiado"; }
          catch (e) { btn.textContent = "No se pudo copiar"; }
          setTimeout(() => (btn.textContent = "Copiar paste"), 1800);
        });
      }
    } catch (e) {
      grid.insertAdjacentHTML("beforeend", '<p class="team-error">No se pudo cargar el detalle del equipo. Usa el botón del pokepaste.</p>');
    }
  });
})();
