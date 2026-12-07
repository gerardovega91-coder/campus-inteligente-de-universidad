/* =====================================================================
   DATOS Y UTILIDADES COMPARTIDAS
   Mismos valores de ejemplo que el campus: tarifa $2.10/kWh, 18,420 kWh
   al mes y la distribución de servicios del resumen original.
   ===================================================================== */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const R = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const f = (n, d = 0) => Number(n).toLocaleString("es-MX", { maximumFractionDigits: d, minimumFractionDigits: d });
  const mx = n => (n < 0 ? "−$" : "$") + f(Math.abs(n));
  const ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nz = t => String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Prepara un canvas para pantallas de alta densidad; devuelve null si está oculto. */
  function canvas(c) {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return null;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const x = c.getContext("2d");
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { x, w, h };
  }

  function rr(x, a, b, w, h, r) {
    x.beginPath();
    if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h);
  }

  const CI = window.CI = { $, $$, R, clamp, f, mx, ic, esc, nz, RM, canvas, rr };

  CI.base = { tarifa: 2.1, kwhMes: 18420, co2: 0.435 };

  /* Servicios eléctricos del resumen original (kW) y su ícono. */
  CI.cats = [
    { id: "clima", n: "Climatización", kw: 88, ic: "snow" },
    { id: "luz", n: "Iluminación", kw: 42, ic: "bulb" },
    { id: "comp", n: "Cómputo", kw: 31, ic: "cpu" },
    { id: "ev", n: "Estacionamiento EV", kw: 12, ic: "plug" },
    { id: "elev", n: "Elevadores", kw: 9, ic: "lift" }
  ];

  CI.hora = () => new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
})();
