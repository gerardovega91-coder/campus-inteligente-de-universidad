/* =====================================================================
   PANEL DE DECISIONES: ahorro de energía y costos por semana, mes y año
   ===================================================================== */
(function () {
  "use strict";
  const { $, $$, f, mx, ic, esc, clamp, canvas } = CI;
  const B = CI.base, CATS = CI.cats;
  const TOT = CATS.reduce((a, c) => a + c.kw, 0);
  CATS.forEach(c => c.share = c.kw / TOT);

  /* Catálogo de medidas.
     ahorro = fracción de los kWh de su categoría; tarifa = fracción del costo (cambio de horario, no de kWh);
     inv = inversión única en MXN; cat "all" = descuenta de todo el consumo (generación propia). */
  const M = [
    { id: "lab", n: "Concentrar laboratorios en bloques de horario", d: "Menos espacios con aire encendido a la vez.", cat: "clima", ahorro: .06, tarifa: 0, inv: 0, esf: "Bajo" },
    { id: "comp", n: "Suspender equipos de cómputo inactivos", d: "Suspensión automática tras 15 min sin uso.", cat: "comp", ahorro: .32, tarifa: 0, inv: 4000, esf: "Bajo", ia: 1 },
    { id: "c24", n: "Termostatos a 24 °C y por horario", d: "Programar el aire según el calendario escolar.", cat: "clima", ahorro: .12, tarifa: 0, inv: 6000, esf: "Bajo" },
    { id: "cpres", n: "Climatización según ocupación real", d: "Eco o apagado cuando la IA no ve personas.", cat: "clima", ahorro: .15, tarifa: 0, inv: 14000, esf: "Medio", ia: 1 },
    { id: "lpres", n: "Apagado de luces por presencia", d: "Sensores y detección de personas por aula.", cat: "luz", ahorro: .28, tarifa: 0, inv: 18000, esf: "Medio", ia: 1 },
    { id: "ev", n: "Cargar vehículos en horario valle", d: "Mover la carga EV a horas de tarifa baja.", cat: "ev", ahorro: 0, tarifa: .22, inv: 3000, esf: "Bajo" },
    { id: "mant", n: "Mantenimiento preventivo del aire", d: "Filtros y gas: el equipo trabaja con menos esfuerzo.", cat: "clima", ahorro: .07, tarifa: 0, inv: 22000, esf: "Medio" },
    { id: "led", n: "Cambio a luminarias LED", d: "Mismo nivel de luz con menos potencia.", cat: "luz", ahorro: .38, tarifa: 0, inv: 85000, esf: "Alto" },
    { id: "elev", n: "Elevadores en modo ahorro", d: "Reposo de cabina y ventilación en horas bajas.", cat: "elev", ahorro: .15, tarifa: 0, inv: 9000, esf: "Medio" },
    { id: "sol", n: "Ampliar la cubierta solar (+30 kWp)", d: "Genera parte de lo que el campus consume.", cat: "all", ahorro: .08, tarifa: 0, inv: 320000, esf: "Alto" }
  ];

  /* Estacionalidad escolar (promedio = 1) para repartir el año. */
  const SEAS = [.95, .98, 1.05, 1.12, 1.2, 1.15, .85, 1, 1.08, 1.05, .98, .79];
  const sm = SEAS.reduce((a, b) => a + b, 0) / 12;
  const PER = {
    sem: { k: 7 / 30, l: "semana", al: "a la semana", b: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], w: [.17, .18, .18, .18, .17, .08, .04] },
    mes: { k: 1, l: "mes", al: "al mes", b: ["Sem 1", "Sem 2", "Sem 3", "Sem 4"], w: [.26, .26, .25, .23] },
    anio: { k: 12, l: "año", al: "al año", b: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"], w: SEAS.map(v => v / sm / 12) }
  };

  /* ---------- Modelo ---------- */
  /* Devuelve valores MENSUALES; se escalan al periodo al mostrarlos. */
  function calc(ids, adopt) {
    const per = {};
    let base = 0, opt = 0, cb = 0, co = 0;
    CATS.forEach(c => {
      const b = B.kwhMes * c.share;
      let rem = 1, tf = 1;
      M.filter(m => m.cat === c.id && ids.has(m.id)).forEach(m => { rem *= 1 - m.ahorro * adopt; tf *= 1 - m.tarifa * adopt; });
      const o = b * rem;
      per[c.id] = { base: b, opt: o, cb: b * B.tarifa, co: o * B.tarifa * tf };
      base += b; opt += o; cb += per[c.id].cb; co += per[c.id].co;
    });
    M.filter(m => m.cat === "all" && ids.has(m.id)).forEach(m => {
      const k = 1 - m.ahorro * adopt;
      opt *= k; co *= k;
      CATS.forEach(c => { per[c.id].opt *= k; per[c.id].co *= k; });
    });
    const inv = M.filter(m => ids.has(m.id)).reduce((a, m) => a + m.inv, 0);
    return { per, base, opt, cb, co, inv, kwh: base - opt, mxn: cb - co };
  }

  const S = { per: "mes", adopt: .85, meta: 15, sel: new Set(), solo: {}, tot: null, msg: "" };
  const pbOf = m => { const s = S.solo[m.id].mxn; return s > 0 ? m.inv / s : Infinity; };
  const prio = m => { const p = pbOf(m); return m.inv === 0 && p !== Infinity ? "ya" : p <= 9 ? "ya" : p <= 24 ? "plan" : "largo"; };
  const PRIO = { ya: ["ok", "Hacer ya"], plan: ["bl", "Planear"], largo: ["", "Largo plazo"] };
  const fmtPb = p => p === Infinity ? "—" : p < .05 ? "Inmediato" : p >= 100 ? "Más de 8 años" : f(p, 1) + " meses";

  function recalc() {
    S.solo = Object.fromEntries(M.map(m => [m.id, calc(new Set([m.id]), S.adopt)]));
    S.tot = calc(S.sel, S.adopt);
  }

  /* ---------- Plan hacia la meta ---------- */
  function plan() {
    const goal = S.meta / 100;
    const order = M.filter(m => S.solo[m.id].kwh > 0).sort((a, b) => pbOf(a) - pbOf(b));
    const ids = new Set();
    let ok = false;
    for (const m of order) {
      ids.add(m.id);
      const t = calc(ids, S.adopt);
      if (t.kwh / t.base >= goal) { ok = true; break; }
    }
    S.sel = ids;
    recalc();
    const pct = S.tot.kwh / S.tot.base * 100;
    S.msg = ok ? `Plan armado con las ${ids.size} medidas de retorno más rápido hasta superar tu meta.`
      : `Aun con todas las medidas útiles llegas a ${f(pct, 1)} %, por debajo de tu meta de ${S.meta} %.`;
    all();
  }

  /* ---------- Vistas ---------- */
  function renderControls() {
    $$("[data-per]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.per === S.per)));
    $("#metaV").textContent = S.meta + " %";
    $("#adoptV").textContent = Math.round(S.adopt * 100) + " %";
  }

  function renderBanner() {
    const p = PER[S.per], t = S.tot, k = p.k, n = S.sel.size;
    const pct = t.base ? t.kwh / t.base * 100 : 0;
    const el = $("#dBanner");
    if (!n) {
      el.className = "banner idle";
      el.innerHTML = `<span class="bi">${ic("target")}</span><div><h3>Elige medidas para ver cuánto puedes ahorrar</h3><p>O pulsa «Armar plan hacia la meta» y el panel selecciona las de retorno más rápido.</p></div>`;
      return;
    }
    const pb = t.mxn > 0 ? t.inv / t.mxn : Infinity;
    const next = M.filter(m => !S.sel.has(m.id) && pbOf(m) < Infinity).sort((a, b) => pbOf(a) - pbOf(b))[0];
    const falta = S.meta - pct;
    const metaTxt = falta <= 0 ? `Cumples tu meta de ${S.meta} %.` : `Te faltan ${f(falta, 1)} puntos para tu meta de ${S.meta} %.`;
    el.className = "banner" + (falta <= 0 ? " ok" : "");
    el.innerHTML = `<span class="bi">${ic(falta <= 0 ? "check" : "target")}</span>
      <div><h3>Ahorras ${mx(t.mxn * k)} ${p.al} (${f(pct, 1)} % de energía) con ${n} medida${n > 1 ? "s" : ""}</h3>
      <p>Inviertes ${mx(t.inv)} y lo recuperas en ${pb === Infinity ? "—" : pb < .05 ? "el primer mes" : f(pb, 1) + " meses"}. ${metaTxt}${next ? ` Siguiente mejor opción: <b>${esc(next.n)}</b> (${fmtPb(pbOf(next))}).` : ""}${S.msg ? ` <em>${esc(S.msg)}</em>` : ""}</p></div>
      <div class="goal" title="Avance hacia la meta"><i style="width:${clamp(pct / S.meta * 100, 0, 100)}%"></i></div>`;
  }

  function renderKpis() {
    const p = PER[S.per], t = S.tot, k = p.k;
    const pct = t.base ? t.kwh / t.base * 100 : 0, pb = t.mxn > 0 ? t.inv / t.mxn : Infinity;
    const K = [
      ["Consumo actual", f(t.base * k), "kWh", "Este " + p.l + ", sin medidas", ""],
      ["Costo actual", mx(t.cb * k), "MXN", "Tarifa de $" + B.tarifa.toFixed(2) + " por kWh", ""],
      ["Energía que ahorras", f(t.kwh * k), "kWh", "−" + f(pct, 1) + " % del consumo", "good"],
      ["Dinero que ahorras", mx(t.mxn * k), "MXN", "Cada " + p.l, "good"],
      ["Inversión", mx(t.inv), "MXN", "Pago único", ""],
      ["Retorno", pb === Infinity ? "—" : pb < .05 ? "Inmediato" : f(pb, 1), pb === Infinity || pb < .05 ? "" : "meses", "Tiempo para recuperar la inversión", ""],
      ["CO₂ evitado", f(t.kwh * k * B.co2 / 1000, 2), "t", "Factor de " + B.co2 + " kg por kWh", ""]
    ];
    $("#dKpis").innerHTML = K.map(x => `<div class="kpi ${x[4]}"><span>${x[0]}</span><b>${x[1]}${x[2] ? `<small>${x[2]}</small>` : ""}</b><em>${x[3]}</em></div>`).join("");
  }

  function renderTable() {
    const p = PER[S.per], k = p.k;
    $("#thAh").textContent = "Ahorro por " + p.l;
    const rows = [...M].sort((a, b) => pbOf(a) - pbOf(b));
    $("#tbl tbody").innerHTML = rows.map(m => {
      const s = S.solo[m.id], pr = prio(m), pb = pbOf(m), on = S.sel.has(m.id);
      return `<tr class="${on ? "on" : ""}">
        <td class="ck"><input type="checkbox" data-m="${m.id}" ${on ? "checked" : ""} aria-label="Aplicar: ${esc(m.n)}"></td>
        <td><b class="mn">${esc(m.n)}</b>${m.ia ? ' <span class="tag">IA</span>' : ""}<span class="md">${esc(m.d)}</span></td>
        <td class="num mono">${mx(s.mxn * k)}<small>${s.kwh > 0 ? f(s.kwh * k) + " kWh" : "solo costo"}</small></td>
        <td class="num mono">${m.inv ? mx(m.inv) : "$0"}</td>
        <td class="num mono">${fmtPb(pb)}</td>
        <td>${m.esf}</td>
        <td><span class="chip ${PRIO[pr][0]}">${PRIO[pr][1]}</span></td></tr>`;
    }).join("");
  }

  function renderCats() {
    const p = PER[S.per], k = p.k, t = S.tot;
    $("#sCat").textContent = "kWh por " + p.l;
    const mxv = Math.max(...CATS.map(c => t.per[c.id].base));
    $("#cats").innerHTML = CATS.map(c => {
      const x = t.per[c.id], d = x.base ? (1 - x.opt / x.base) * 100 : 0;
      return `<div class="cat"><div class="ct"><span>${ic(c.ic)}${c.n}</span><b class="mono">${f(x.opt * k)}<small>${d > .05 ? " −" + f(d, 0) + " %" : ""}</small></b></div>
        <div class="trk"><i class="b" style="width:${x.base / mxv * 100}%"></i><i class="o" style="width:${x.opt / mxv * 100}%"></i></div></div>`;
    }).join("");
  }

  /* Lo que la IA de presencia observa hoy (si el módulo está cargado). */
  function renderIaTile() {
    const el = $("#iaTile");
    const s = CI.ia && CI.ia.stats && CI.ia.stats();
    if (!s) { el.innerHTML = ""; return; }
    const pct = s.totKw ? s.wasteKw / s.totKw * 100 : 0;
    const mes = s.wasteKw * 8 * 22 * B.tarifa;
    el.innerHTML = `<div class="ch-h"><h3>${ic("eye")} Lo que ve la IA hoy</h3><a class="lnk" href="#ia" data-go="ia">Ver en vivo</a></div>
      <p class="big"><b class="mono">${f(pct, 0)} %</b> de la potencia de aulas y cómputo está en espacios <u>sin personas</u> (${f(s.wasteKw, 1)} kW).</p>
      <p class="muted">Si ese patrón se repite 8 h al día durante 22 días, perderías cerca de <b>${mx(mes)}</b> al mes. Respalda las medidas marcadas con <span class="tag">IA</span>.</p>
      <p class="muted">Desperdicio detectado hoy: <b>${f(s.wasteKwh, 1)} kWh</b> · Ahorro logrado por la IA: <b>${f(s.ahorroKwh, 1)} kWh</b></p>`;
  }

  /* ---------- Gráficas ---------- */
  const niceMax = v => { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; };
  const short = v => Math.abs(v) >= 1e6 ? f(v / 1e6, 1) + " M" : Math.abs(v) >= 1000 ? f(v / 1000, Math.abs(v) >= 1e4 ? 0 : 1) + " k" : f(v);
  let geo = null;

  function drawBars() {
    const c = canvas($("#chBars")); if (!c) return;
    const { x, w, h } = c, p = PER[S.per];
    x.clearRect(0, 0, w, h);
    const tot = B.kwhMes * p.k, base = p.w.map(s => tot * s), ratio = S.tot.base ? S.tot.opt / S.tot.base : 1;
    const pl = 46, pr = 6, pt = 10, pb = 24, n = base.length, gw = (w - pl - pr) / n;
    const top = niceMax(Math.max(...base) * 1.04), py = v => pt + (1 - v / top) * (h - pt - pb);
    x.font = '11px "JetBrains Mono",monospace';
    for (let i = 0; i <= 4; i++) {
      const v = top * i / 4, y = py(v);
      x.strokeStyle = "rgba(150,185,215,.12)"; x.lineWidth = 1; x.beginPath(); x.moveTo(pl, y); x.lineTo(w - pr, y); x.stroke();
      x.fillStyle = "#8498ab"; x.textAlign = "right"; x.textBaseline = "middle"; x.fillText(short(v), pl - 8, y);
    }
    const bw = Math.min(26, gw * .34);
    base.forEach((b, i) => {
      const cx = pl + gw * (i + .5);
      x.fillStyle = "rgba(132,152,171,.5)"; CI.rr(x, cx - bw - 1.5, py(b), bw, h - pb - py(b), 3); x.fill();
      x.fillStyle = "#3fd8bd"; CI.rr(x, cx + 1.5, py(b * ratio), bw, h - pb - py(b * ratio), 3); x.fill();
      x.fillStyle = "#8498ab"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillText(p.b[i], cx, h - 7);
    });
    geo = { pl, gw, n, base, ratio, p };
  }

  function drawFlow() {
    const c = canvas($("#chFlow")); if (!c) return;
    const { x, w, h } = c, t = S.tot;
    x.clearRect(0, 0, w, h);
    if (!S.sel.size || t.mxn <= 0) {
      x.fillStyle = "#8498ab"; x.font = '14px Inter,sans-serif'; x.textAlign = "center"; x.fillText("Elige medidas con ahorro para ver el retorno", w / 2, h / 2); return;
    }
    const pl = 50, pr = 14, pt = 14, pb = 26, N = 24, y24 = -t.inv + N * t.mxn;
    const lo = -(t.inv || y24 * .1), hi = Math.max(y24, 1);
    const step = niceMax((hi - lo) / 4), mn = Math.floor(lo / step) * step, mxv = Math.ceil(hi / step) * step;
    const px = m => pl + m / N * (w - pl - pr), py = v => pt + (1 - (v - mn) / (mxv - mn)) * (h - pt - pb);
    x.font = '11px "JetBrains Mono",monospace'; x.textBaseline = "middle";
    for (let v = mn; v <= mxv + 1; v += step) {
      const y = py(v);
      x.strokeStyle = v === 0 ? "rgba(233,239,246,.45)" : "rgba(150,185,215,.12)"; x.lineWidth = v === 0 ? 1.4 : 1;
      x.beginPath(); x.moveTo(pl, y); x.lineTo(w - pr, y); x.stroke();
      x.fillStyle = "#8498ab"; x.textAlign = "right"; x.fillText("$" + short(v), pl - 8, y);
    }
    x.textBaseline = "alphabetic"; x.textAlign = "center"; x.fillStyle = "#8498ab";
    [0, 6, 12, 18, 24].forEach(m => x.fillText(m + (m === 24 ? " meses" : ""), px(m), h - 7));
    const y0 = py(0), line = () => { x.beginPath(); x.moveTo(px(0), py(-t.inv)); x.lineTo(px(N), py(y24)); };
    x.save(); x.beginPath(); x.rect(pl, y0, w - pl - pr, h); x.clip(); line(); x.lineTo(px(N), y0); x.lineTo(px(0), y0); x.closePath(); x.fillStyle = "rgba(255,178,91,.16)"; x.fill(); x.restore();
    x.save(); x.beginPath(); x.rect(pl, 0, w - pl - pr, y0); x.clip(); line(); x.lineTo(px(N), y0); x.lineTo(px(0), y0); x.closePath(); x.fillStyle = "rgba(63,216,189,.2)"; x.fill(); x.restore();
    line(); x.strokeStyle = "#3fd8bd"; x.lineWidth = 2.2; x.stroke();
    const pb2 = t.inv / t.mxn;
    if (t.inv > 0 && pb2 <= N) {
      const X = px(pb2); x.fillStyle = "rgba(63,216,189,.25)"; x.beginPath(); x.arc(X, y0, 8, 0, 7); x.fill();
      x.fillStyle = "#3fd8bd"; x.beginPath(); x.arc(X, y0, 4, 0, 7); x.fill();
      x.font = '600 12px Inter,sans-serif'; x.textAlign = X > w * .6 ? "right" : "left"; x.fillStyle = "#e9eff6";
      x.fillText("Recuperas en " + f(pb2, 1) + " meses", X + (X > w * .6 ? -12 : 12), y0 + 22);
    } else if (t.inv > 0) {
      x.font = '600 12px Inter,sans-serif'; x.textAlign = "right"; x.fillStyle = "#ffb25b"; x.fillText("No se recupera dentro de 24 meses", w - pr, pt + 10);
    }
  }

  function bindTip() {
    const cv = $("#chBars"), tip = $("#tip");
    const hide = () => { tip.hidden = true; };
    cv.addEventListener("pointermove", e => {
      if (!geo) return;
      const r = cv.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - geo.pl) / geo.gw);
      if (i < 0 || i >= geo.n) return hide();
      const b = geo.base[i], o = b * geo.ratio;
      tip.innerHTML = `<b>${geo.p.b[i]}</b><span>Actual: ${f(b)} kWh · ${mx(b * B.tarifa)}</span><span>Con medidas: ${f(o)} kWh</span><span class="g">Ahorro: ${f(b - o)} kWh</span>`;
      tip.hidden = false;
      const x = clamp(e.clientX - r.left + 12, 0, r.width - tip.offsetWidth - 4);
      tip.style.left = x + "px"; tip.style.top = Math.max(0, e.clientY - r.top - 70) + "px";
    });
    cv.addEventListener("pointerleave", hide);
  }

  /* ---------- CSV ---------- */
  function csv() {
    const p = PER[S.per], k = p.k;
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const rows = [["Medida", "Seleccionada", "Ahorro del " + p.l + " (MXN)", "Ahorro del " + p.l + " (kWh)", "Inversión (MXN)", "Retorno (meses)", "Esfuerzo", "Prioridad"]];
    [...M].sort((a, b) => pbOf(a) - pbOf(b)).forEach(m => {
      const s = S.solo[m.id], pb = pbOf(m);
      rows.push([m.n, S.sel.has(m.id) ? "Sí" : "No", (s.mxn * k).toFixed(0), (s.kwh * k).toFixed(0), m.inv, pb === Infinity ? "" : pb.toFixed(1), m.esf, PRIO[prio(m)][1]]);
    });
    const t = S.tot;
    rows.push([], ["Total de la selección", "", (t.mxn * k).toFixed(0), (t.kwh * k).toFixed(0), t.inv, t.mxn > 0 ? (t.inv / t.mxn).toFixed(1) : "", "", ""]);
    const blob = new Blob(["﻿" + rows.map(r => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "decisiones-ahorro-" + S.per + ".csv";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  /* ---------- Conjunto ---------- */
  function all() {
    renderControls(); renderBanner(); renderKpis(); renderTable(); renderCats(); renderIaTile();
    $("#hBars").textContent = "Consumo por " + ({ sem: "día", mes: "semana", anio: "mes" })[S.per];
    $("#sBars").textContent = "kWh · " + PER[S.per].l + " completo";
    drawBars(); drawFlow();
    publicar();
  }
  /* Avisa al campus (si nos muestra incrustados) cuánto se ahorra por semana, mes y año. */
  function publicar() {
    if (parent === window || !S.tot) return;
    const t = S.tot, pct = t.base ? t.kwh / t.base * 100 : 0;
    parent.postMessage({ ci: "ahorro", n: S.sel.size, pct,
      mxn: { sem: t.mxn * PER.sem.k, mes: t.mxn * PER.mes.k, anio: t.mxn * PER.anio.k },
      kwh: { sem: t.kwh * PER.sem.k, mes: t.kwh * PER.mes.k, anio: t.kwh * PER.anio.k },
      inv: t.inv, retorno: t.mxn > 0 ? t.inv / t.mxn : null }, "*");
  }
  function change() { S.msg = ""; recalc(); all(); }

  function init() {
    S.sel = new Set();
    recalc();
    M.filter(m => prio(m) === "ya").forEach(m => S.sel.add(m.id));
    recalc();
    $$("[data-per]").forEach(b => b.onclick = () => { S.per = b.dataset.per; S.msg = ""; all(); });
    $("#meta").oninput = e => { S.meta = +e.target.value; S.msg = ""; renderControls(); renderBanner(); };
    $("#adopt").oninput = e => { S.adopt = +e.target.value / 100; change(); };
    $("#bPlan").onclick = plan;
    $("#bCsv").onclick = csv;
    $("#tbl").addEventListener("change", e => {
      const id = e.target.dataset && e.target.dataset.m; if (!id) return;
      e.target.checked ? S.sel.add(id) : S.sel.delete(id); change();
    });
    bindTip();
    all();
    if ("ResizeObserver" in window) new ResizeObserver(() => { if (!$("#v-dec").hidden) { drawBars(); drawFlow(); } }).observe($("#v-dec"));
  }

  CI.dec = { init, all, renderIaTile, redraw() { drawBars(); drawFlow(); } };
})();
