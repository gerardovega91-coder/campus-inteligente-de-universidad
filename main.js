/* Navegación entre vistas, reloj y arranque. No toca el resto del campus. */
(function () {
  "use strict";
  const { $, $$ } = CI;
  const V = {
    dec: { t: "Panel de decisiones", s: "Ahorro de energía y costos por semana, mes y año", h: "decisiones" },
    ia: { t: "IA de presencia", s: "Detecta personas en aulas y salas de cómputo y recomienda acciones", h: "ia" }
  };
  const BYH = { decisiones: "dec", ia: "ia" };
  let cur = null;
  /* Modo incrustado: el campus muestra esta página dentro de un iframe (?embed=dec o ?embed=ia). */
  const EMB = new URLSearchParams(location.search).get("embed");
  if (EMB === "dec" || EMB === "ia") document.documentElement.classList.add("embed");

  function show(v) {
    if (!V[v] || cur === v) return;
    cur = v;
    $$(".view").forEach(x => x.hidden = x.id !== "v-" + v);
    $$("#nav button").forEach(b => b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
    $("#tit").textContent = V[v].t; $("#sub").textContent = V[v].s;
    CI.ia.setVisible(v === "ia");
    if (v === "dec") { CI.dec.all(); }
  }
  function go(v) { const h = "#" + V[v].h; if (location.hash !== h) location.hash = h; else show(v); }

  CI.ia.init();
  CI.dec.init();
  $$("#nav button").forEach(b => b.onclick = () => go(b.dataset.v));
  document.addEventListener("click", e => { const a = e.target.closest("[data-go]"); if (a) { e.preventDefault(); if (EMB) parent.postMessage({ ci: "ir", v: a.dataset.go }, "*"); else go(a.dataset.go); } });
  addEventListener("hashchange", () => { if (!EMB) show(BYH[location.hash.slice(1)] || "dec"); });
  show(EMB || BYH[location.hash.slice(1)] || "dec");

  if (EMB && parent !== window) {
    let last = 0;
    const avisar = () => {
      const h = Math.ceil($("#v-" + EMB).getBoundingClientRect().height);
      if (h && Math.abs(h - last) > 1) { last = h; parent.postMessage({ ci: "alto", id: EMB, h }, "*"); }
    };
    if ("ResizeObserver" in window) new ResizeObserver(avisar).observe($("#v-" + EMB));
    setInterval(avisar, 1000);
  }

  setInterval(() => { $("#clock").textContent = new Date().toLocaleTimeString("es-MX"); }, 1000);
  $("#clock").textContent = new Date().toLocaleTimeString("es-MX");
})();
