/* Integra en el campus el panel de decisiones y la IA de presencia, sin tocar su código:
   agrega dos accesos debajo de «Simulador» y una vista con el ahorro arriba, el panel y, debajo, la IA.
   Los paneles viven en panel-ia/ y se muestran en iframes (index.html?embed=dec / ?embed=ia). */
(function () {
  "use strict";
  const nav = document.getElementById("nav"), views = document.querySelector(".views");
  if (!nav || !views) return;
  const f = (n, d = 0) => Number(n).toLocaleString("es-MX", { maximumFractionDigits: d });
  const mx = n => "$" + f(n);
  const SVG = {
    dec: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18M7 15l4-4 3 3 5-6"/></svg>',
    ia: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };

  /* ---- Vista ---- */
  const sec = document.createElement("section");
  sec.className = "view"; sec.id = "v-ahorro"; sec.hidden = true;
  sec.innerHTML = `
    <div class="ah-top" aria-live="polite">
      <div class="k"><span>Ahorro a la semana</span><b id="ahS">—</b><em id="ahSk"></em></div>
      <div class="k"><span>Ahorro al mes</span><b id="ahM">—</b><em id="ahMk"></em></div>
      <div class="k"><span>Ahorro al año</span><b id="ahA">—</b><em id="ahAk"></em></div>
    </div>
    <div class="ah-sec" id="ah-dec"><h3>Panel de decisiones <small>Elige medidas y mira cuánto ahorras</small></h3>
      <iframe id="fr-dec" title="Panel de decisiones de ahorro" src="panel-ia/index.html?embed=dec"></iframe></div>
    <div class="ah-sec" id="ah-ia"><h3>IA de presencia <small>Simula personas y fallas en aulas y salas de cómputo</small></h3>
      <iframe id="fr-ia" title="IA de presencia en aulas y cómputo" src="panel-ia/index.html?embed=ia"></iframe></div>`;
  views.appendChild(sec);

  /* ---- Accesos en el menú ---- */
  const sep = document.createElement("div"); sep.className = "nv-sep"; sep.textContent = "Ahorro e IA";
  const bDec = document.createElement("button");
  bDec.innerHTML = `${SVG.dec}<span>Decisiones</span><span class="nv-ahorro" id="nvAh" title="Ahorro estimado al mes"></span>`;
  const bIa = document.createElement("button");
  bIa.innerHTML = `${SVG.ia}<span>IA de presencia</span><span class="nv-badge" id="nvIa" hidden>0</span>`;
  nav.append(sep, bDec, bIa);

  /* Las vistas del campus se alternan con la variable global `cur`; se reinicia para que
     volver a pulsar la vista anterior funcione. */
  function abrir(donde, btn) {
    document.querySelectorAll(".view").forEach(v => v.hidden = v !== sec);
    nav.querySelectorAll("button").forEach(b => b === btn ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    document.getElementById("tit").textContent = "Ahorro e IA de presencia";
    document.getElementById("sub").textContent = "Decisiones de energía y costos, y detección de personas en aulas y cómputo";
    try { cur = null; } catch (e) { /* sin acceso: la navegación sigue funcionando */ }
    sec.scrollTop = 0;
    const t = document.getElementById(donde);
    if (t && donde !== "ah-dec") requestAnimationFrame(() => sec.scrollTo({ top: t.offsetTop - 8 }));
  }
  bDec.onclick = () => abrir("ah-dec", bDec);
  bIa.onclick = () => abrir("ah-ia", bIa);

  /* ---- Datos que llegan de los paneles ---- */
  addEventListener("message", e => {
    const d = e.data; if (!d || typeof d !== "object") return;
    const fd = document.getElementById("fr-dec"), fi = document.getElementById("fr-ia");
    if (e.source !== (fd && fd.contentWindow) && e.source !== (fi && fi.contentWindow)) return;
    if (d.ci === "alto" && Number.isFinite(d.h)) {
      const fr = d.id === "dec" ? fd : d.id === "ia" ? fi : null;
      if (fr) fr.style.height = Math.min(Math.max(d.h, 300), 4000) + "px";
    } else if (d.ci === "ahorro" && d.mxn) {
      const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      set("ahS", mx(d.mxn.sem)); set("ahM", mx(d.mxn.mes)); set("ahA", mx(d.mxn.anio));
      set("ahSk", f(d.kwh.sem) + " kWh · " + d.n + " medidas");
      set("ahMk", f(d.kwh.mes) + " kWh · " + f(d.pct, 1) + " % de energía");
      set("ahAk", f(d.kwh.anio) + " kWh · retorno " + (d.retorno == null ? "—" : f(d.retorno, 1) + " meses"));
      set("nvAh", mx(d.mxn.mes) + "/mes");
    } else if (d.ci === "ir") {
      const t = document.getElementById(d.v === "ia" ? "ah-ia" : "ah-dec");
      if (t) sec.scrollTo({ top: t.offsetTop - 8 });
    } else if (d.ci === "ia") {
      const b = document.getElementById("nvIa"); b.textContent = d.recs; b.hidden = !d.recs;
    }
  });
  /* Sin los paneles cargados, el acceso muestra un valor de ejemplo hasta que lleguen los datos. */
})();
