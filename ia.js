/* =====================================================================
   IA DE PRESENCIA (simulada): detecta personas en aulas y salas de cómputo
   y recomienda acciones. 1 segundo real = 1 minuto simulado.
   No usa cámara ni imágenes reales: todo se dibuja y calcula aquí.
   ===================================================================== */
(function () {
  "use strict";
  const { $, $$, R, clamp, f, mx, ic, esc, nz, canvas, rr, RM } = CI;
  const TAR = CI.base.tarifa, PCKW = .12, GX = 20, GY = 12;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const DEF = [
    { id: "A101", n: "Aula 101", tipo: "aula", r: 5, c: 8, luzKw: 1.4, climaKw: 5.5 },
    { id: "A102", n: "Aula 102", tipo: "aula", r: 5, c: 8, luzKw: 1.4, climaKw: 5.5 },
    { id: "A204", n: "Aula 204", tipo: "aula", r: 5, c: 7, luzKw: 1.2, climaKw: 4.8 },
    { id: "A205", n: "Aula 205", tipo: "aula", r: 5, c: 6, luzKw: 1.0, climaKw: 4.2 },
    { id: "C1", n: "Cómputo 1", tipo: "computo", r: 5, c: 6, luzKw: 1.0, climaKw: 4.5 },
    { id: "C2", n: "Cómputo 2", tipo: "computo", r: 4, c: 6, luzKw: .9, climaKw: 4.0 },
    { id: "C3", n: "Cómputo Biblioteca", tipo: "computo", r: 4, c: 5, luzKw: .8, climaKw: 3.6 },
    { id: "C4", n: "Lab. de cómputo", tipo: "computo", r: 4, c: 6, luzKw: .9, climaKw: 4.0 }
  ];
  /* Estado inicial pensado para que haya casos distintos desde el primer segundo. */
  const INIT = {
    A101: { fase: "clase", n: 28, t: 44 }, A102: { fase: "libre", prox: 52, vacio: 14 },
    A204: { fase: "clase", n: 6, t: 58 }, A205: { fase: "clase", n: 28, t: 38 },
    C1: { fase: "clase", n: 22, t: 50, idle: 3 }, C2: { fase: "libre", prox: 27, vacio: 22, idle: 14 },
    C3: { fase: "clase", n: 3, t: 40, idle: 1 }, C4: { fase: "clase", n: 18, t: 46, idle: 4 }
  };

  const ST = { waste: 14.6, ahorro: 6.2, sel: "A101", boxes: true, heat: false, eq: true, log: [] };
  let ROOMS = [];

  /* ---------- Modelo de cada espacio ---------- */
  function colXs(c) {
    const slots = c + 1, arr = [...Array(slots)].map((_, i) => .1 + .8 * i / (slots - 1)), m = Math.floor(slots / 2);
    return { xs: arr.filter((_, i) => i !== m), aisle: arr[m] };
  }
  function mk(d) {
    const { xs, aisle } = colXs(d.c), seats = [];
    for (let i = 0; i < d.r; i++) for (let j = 0; j < d.c; j++) seats.push({ x: xs[j], y: .36 + .48 * i / (d.r - 1), who: null, on: false });
    return Object.assign({}, d, {
      cap: d.r * d.c, seats, aisle, luz: true, clima: "on", people: [], fase: "libre", t: 0, prox: null, vacio: 0,
      queueIn: 0, queueOut: 0, inT: 0, outT: 0, heat: new Float32Array(GX * GY), waste: 0, porIA: false, autoOn: null,
      refuerzo: false, dejar: null
    });
  }
  const persona = (x, y) => ({ x, y, path: [], seat: null, sit: false, leaving: false, conf: R(.82, .98), ph: Math.random() * 6 });
  const libres = r => r.seats.filter(s => !s.who);

  function sentarInicial(r, n) {
    shuffle(libres(r)).slice(0, n).forEach(s => {
      const p = persona(s.x, s.y); p.sit = true; p.seat = s; s.who = p; s.on = true; r.people.push(p);
    });
  }
  function spawn(r) {
    const l = libres(r);
    if (!l.length) { r.queueIn = 0; return; }
    const s = l[Math.floor(Math.random() * l.length)], p = persona(r.aisle, .99);
    p.seat = s; s.who = p; p.path = [{ x: r.aisle, y: s.y }, { x: s.x, y: s.y }]; r.people.push(p);
    r.luz = true; if (r.clima === "off") r.clima = "on";
    r.porIA = false; r.autoOn = null;
  }
  function salir(r, n) {
    shuffle(r.people.filter(p => !p.leaving)).slice(0, n).forEach(p => {
      p.leaving = true;
      if (p.seat) { const s = p.seat; s.who = null; if (r.tipo === "computo") s.on = Math.random() < .65; p.seat = null; }
      p.sit = false; p.path = [{ x: r.aisle, y: p.y }, { x: r.aisle, y: 1.03 }];
    });
  }

  /* ---------- Potencia y estado ---------- */
  function pot(r) {
    const lz = r.luz ? r.luzKw : 0;
    const cl = (r.clima === "on" ? r.climaKw : r.clima === "eco" ? r.climaKw * .6 : 0) + (r.refuerzo && r.clima !== "off" ? r.climaKw * .15 : 0);
    const pc = r.tipo === "computo" ? r.seats.filter(s => s.on).length * PCKW : 0;
    return { lz, cl, pc, t: lz + cl + pc };
  }
  const idleN = r => r.tipo === "computo" ? r.seats.filter(s => s.on && !(s.who && s.who.sit)).length : 0;
  const onN = r => r.seats.filter(s => s.on).length;
  const vacia = r => r.people.length === 0;
  function estado(r) {
    const n = r.people.length, o = n / r.cap;
    if (!n) return ["", "Vacía"];
    return o >= .9 ? ["warn", "Llena"] : o < .28 ? ["bl", "Poca gente"] : ["ok", "En uso"];
  }

  /* ---------- Física (movimiento de personas) ---------- */
  function fisica(dt) {
    ROOMS.forEach(r => {
      if (r.queueIn > 0) { r.inT -= dt; if (r.inT <= 0) { spawn(r); r.queueIn = Math.max(0, r.queueIn - 1); r.inT = R(.3, .8); } }
      if (r.queueOut > 0) { r.outT -= dt; if (r.outT <= 0) { salir(r, 1); r.queueOut--; r.outT = R(.25, .7); } }
      for (let i = r.people.length - 1; i >= 0; i--) {
        const p = r.people[i], tg = p.path[0];
        if (tg) {
          const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy * .62) || 1e-6, st = .2 * dt;
          if (d <= st) {
            p.x = tg.x; p.y = tg.y; p.path.shift();
            if (!p.path.length) {
              if (p.leaving) { r.people.splice(i, 1); continue; }
              p.sit = true; if (r.tipo === "computo" && p.seat) p.seat.on = true;
            }
          } else { p.x += dx / d * st; p.y += dy / d * st; }
        }
        const gx = Math.floor(clamp(p.x, 0, .999) * GX), gy = Math.floor(clamp(p.y, 0, .999) * GY);
        r.heat[gy * GX + gx] += dt;
      }
      const dk = 1 - dt * .03;
      for (let k = 0; k < r.heat.length; k++) r.heat[k] *= dk;
      if (!r.people.length && r.dejar && !r.queueOut) {
        if (!r.dejar.luz) r.luz = false;
        if (!r.dejar.clima) r.clima = "off";
        r.dejar = null;
      }
    });
  }

  /* ---------- Reloj de la simulación (1 s = 1 min) ---------- */
  function iniciarClase(r) {
    r.fase = "clase"; r.prox = null; r.autoOn = null; r.t = Math.round(R(40, 75));
    const k = Math.random() < .3 ? R(.1, .26) : R(.55, .95);
    r.queueIn = Math.max(2, Math.round(r.cap * k));
  }
  function terminarClase(r) {
    r.fase = "libre"; r.queueIn = 0; r.queueOut = r.people.length; r.prox = Math.round(R(25, 80));
    r.dejar = { luz: Math.random() < .85, clima: Math.random() < .9 }; r.refuerzo = false;
  }
  function minuto() {
    ROOMS.forEach(r => {
      const p = pot(r);
      if (vacia(r)) {
        r.vacio++;
        if (p.t > .05) { ST.waste += p.t / 60; r.waste += p.t / 60; }
        if (r.porIA) ST.ahorro += ((r.luz ? 0 : r.luzKw) + (r.clima === "off" ? r.climaKw : r.clima === "eco" ? r.climaKw * .4 : 0)) / 60;
      } else r.vacio = 0;
      if (r.fase === "clase") {
        if (!r.queueIn && !r.queueOut && Math.random() < .07) {
          if (Math.random() < .5 && r.people.length < r.cap) r.queueIn = 1; else if (r.people.length > 2) r.queueOut = 1;
        }
        if (--r.t <= 0) terminarClase(r);
      } else if (r.prox != null) {
        r.prox--;
        if (r.autoOn != null && r.prox <= r.autoOn) {
          r.autoOn = null; r.clima = "on"; r.luz = true;
          bitacora(`La IA encendió el clima de ${r.n} antes de la clase.`);
        }
        if (r.prox <= 0) iniciarClase(r);
      }
    });
    ST.recs = calcRecs();
    actualizar();
  }

  /* ---------- Motor de recomendaciones ---------- */
  const apagar = r => { r.luz = false; r.clima = "off"; r.seats.forEach(s => { if (!s.who) s.on = false; }); };
  function destino(r, n) {
    return ROOMS.find(o => o !== r && o.tipo === r.tipo && o.fase === "clase" && o.people.length > 0 &&
      o.cap - o.people.length - o.queueIn >= n && (o.people.length + n) / o.cap <= .85);
  }
  function calcRecs() {
    const out = [];
    ROOMS.forEach(r => {
      const n = r.people.length, p = pot(r), pct = Math.round(n / r.cap * 100), idle = idleN(r);
      if (vacia(r) && !r.queueIn && r.vacio >= 4 && p.t > .05) {
        if (r.prox != null && r.prox >= 25) out.push({
          key: r.id + ":apagar", r, prio: 0, tipo: "apagar", kw: p.t, conf: .97, btn: "Apagar y programar",
          tit: `Apagar ${r.n} y programar el encendido`,
          why: `Sin personas hace ${r.vacio} min y gasta ${f(p.t, 1)} kW. La próxima clase empieza en ${r.prox} min: la IA apaga todo y vuelve a encender el aire 10 min antes.`,
          apply: () => { apagar(r); r.autoOn = 10; r.porIA = true; }
        });
        else out.push({
          key: r.id + ":eco", r, prio: 0, tipo: "eco", kw: p.lz + p.pc + p.cl * .4, conf: .93, btn: "Dejar en modo eco",
          tit: `Dejar ${r.n} en modo eco`,
          why: `Vacía hace ${r.vacio} min, pero la clase empieza en ${r.prox == null ? "poco" : r.prox + " min"}. Apagar el aire obligaría a enfriar de nuevo; el modo eco ahorra sin perder confort.`,
          apply: () => { r.luz = false; r.clima = "eco"; r.seats.forEach(s => { if (!s.who) s.on = false; }); r.porIA = true; }
        });
      }
      if (!vacia(r) && r.tipo === "computo" && idle >= 3 && idle / Math.max(1, onN(r)) >= .25) out.push({
        key: r.id + ":pcs", r, prio: 1, tipo: "suspender", kw: idle * (PCKW - .01), conf: .95, btn: "Suspender equipos",
        tit: `Suspender ${idle} equipos sin usuario en ${r.n}`,
        why: `Hay ${onN(r)} equipos encendidos y solo ${n} en uso. Los ${idle} restantes consumen aunque nadie los use.`,
        apply: () => { r.seats.forEach(s => { if (!(s.who && s.who.sit)) s.on = false; }); }
      });
      if (r.fase === "clase" && n > 0 && !r.queueIn && n / r.cap < .28) {
        const d = destino(r, n);
        if (d) out.push({
          key: r.id + ":mover", r, prio: 0, tipo: "mover", kw: p.t, conf: .9, btn: "Aplicar reubicación",
          tit: `Reubicar el grupo de ${r.n} a ${d.n}`,
          why: `${r.n} está al ${pct} % de su capacidad (${n} de ${r.cap}). ${d.n} ya está en uso y quedaría al ${Math.round((d.people.length + n) / d.cap * 100)} %. Moverlo permite apagar ${r.n} y ahorrar ${f(p.t, 1)} kW.`,
          apply: () => { d.queueIn += n; r.queueOut = r.people.length; r.queueIn = 0; r.fase = "libre"; r.prox = Math.round(R(35, 75)); r.dejar = { luz: false, clima: false }; r.porIA = true; }
        });
        else if (r.clima === "on") out.push({
          key: r.id + ":eco", r, prio: 1, tipo: "eco", kw: p.cl * .4, conf: .88, btn: "Dejar en modo eco",
          tit: `Modo eco en ${r.n} por poca asistencia`,
          why: `Solo ${n} personas en un espacio de ${r.cap} (${pct} %) y no hay otro espacio al que moverlas. Subir el termostato a 25 °C ahorra ${f(p.cl * .4, 1)} kW.`,
          apply: () => { r.clima = "eco"; }
        });
      } else if (r.fase === "clase" && n / r.cap >= .28 && n / r.cap < .5 && r.clima === "on") out.push({
        key: r.id + ":eco2", r, prio: 2, tipo: "eco", kw: p.cl * .4, conf: .84, btn: "Subir a 25 °C",
        tit: `Subir el termostato de ${r.n} a 25 °C`,
        why: `Ocupación media (${pct} %): el calor corporal es bajo y el aire está al máximo. Un grado más no se nota y ahorra ${f(p.cl * .4, 1)} kW.`,
        apply: () => { r.clima = "eco"; }
      });
      if (r.fase === "clase" && n / r.cap >= .9 && !r.refuerzo) {
        const lib = ROOMS.filter(o => o !== r && o.tipo === r.tipo && vacia(o)).map(o => o.n)[0];
        out.push({
          key: r.id + ":vent", r, prio: 1, tipo: "confort", kw: -r.climaKw * .15, conf: .91, btn: "Reforzar ventilación",
          tit: `Reforzar la ventilación de ${r.n}`,
          why: `${n} de ${r.cap} lugares ocupados (${pct} %). Con tanta gente la temperatura sube rápido; reforzar el aire evita que alguien lo fuerce a mano después.${lib ? " " + lib + " está libre si hace falta dividir el grupo." : ""}`,
          apply: () => { r.refuerzo = true; }
        });
      }
      if (vacia(r) && r.fase === "libre" && r.clima === "off" && r.autoOn == null && r.prox != null && r.prox <= 12) out.push({
        key: r.id + ":pre", r, prio: 2, tipo: "preparar", kw: -r.climaKw, conf: .9, btn: "Preparar el espacio",
        tit: `Preparar ${r.n} para la clase de en ${r.prox} min`,
        why: `El aire está apagado y la clase empieza pronto. Tarda unos 10 min en llegar a 24 °C; encenderlo ahora evita que el grupo llegue a un salón caliente.`,
        apply: () => { r.clima = "on"; r.luz = true; r.porIA = false; }
      });
    });
    return out.sort((a, b) => a.prio - b.prio || b.kw - a.kw);
  }

  function aplicar(key) {
    const rc = (ST.recs || []).find(x => x.key === key); if (!rc) return;
    rc.apply(); bitacora(`${rc.btn}: ${rc.r.n}.`);
    ST.recs = calcRecs(); actualizar();
  }
  const SEGURAS = ["apagar", "eco", "suspender", "preparar"];
  function aplicarSeguras() {
    const l = (ST.recs || []).filter(x => SEGURAS.includes(x.tipo)); if (!l.length) return 0;
    l.forEach(x => { x.apply(); bitacora(`${x.btn}: ${x.r.n}.`); });
    ST.recs = calcRecs(); actualizar(); return l.length;
  }
  function bitacora(t) {
    ST.log.unshift({ t: CI.hora(), x: t }); ST.log.length = Math.min(ST.log.length, 6);
    const h = $("#hist"); if (!h) return;
    h.innerHTML = ST.log.map(l => `<li><time class="mono">${l.t}</time><span>${esc(l.x)}</span></li>`).join("");
  }

  /* ---------- Dibujo de la cámara simulada ---------- */
  function draw(r, cv, o) {
    const c = canvas(cv); if (!c) return;
    const { x, w, h } = c, u = w / 640, lit = r.luz, t = performance.now() / 1000;
    x.clearRect(0, 0, w, h);
    x.fillStyle = lit ? "#0f1e2e" : "#070e16"; x.fillRect(0, 0, w, h);
    x.strokeStyle = lit ? "rgba(150,185,215,.07)" : "rgba(150,185,215,.035)"; x.lineWidth = 1;
    for (let i = 1; i < 16; i++) { x.beginPath(); x.moveTo(w * i / 16, 0); x.lineTo(w * i / 16, h); x.stroke(); }
    for (let i = 1; i < 10; i++) { x.beginPath(); x.moveTo(0, h * i / 10); x.lineTo(w, h * i / 10); x.stroke(); }
    x.fillStyle = lit ? "#20384f" : "#0f1c29"; rr(x, w * .25, h * .02, w * .5, h * .035, 4 * u); x.fill();
    x.fillStyle = lit ? "rgba(63,216,189,.35)" : "rgba(63,216,189,.12)"; rr(x, w * (r.aisle - .035), h * .975, w * .07, h * .025, 2 * u); x.fill();
    const comp = r.tipo === "computo", dw = Math.min(.074, (r.seats[1].x - r.seats[0].x) * .84) * w, dh = h * .05;
    r.seats.forEach(s => {
      x.fillStyle = lit ? "#1a2f44" : "#0d1926"; rr(x, s.x * w - dw / 2, s.y * h - h * .085, dw, dh, 3 * u); x.fill();
      if (comp) {
        const use = s.who && s.who.sit;
        x.fillStyle = !s.on ? "#0b141e" : use ? "#4a9ae8" : "#2c6aa8";
        rr(x, s.x * w - dw * .3, s.y * h - h * .082, dw * .6, h * .032, 2 * u); x.fill();
      }
    });
    if (o.heat) {
      const cw = w / GX, ch = h / GY;
      for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
        const v = r.heat[gy * GX + gx]; if (v < .15) continue;
        x.fillStyle = `rgba(255,${Math.round(178 - clamp(v / 14, 0, 1) * 90)},91,${clamp(v / 18, .06, .55)})`; x.fillRect(gx * cw, gy * ch, cw + .5, ch + .5);
      }
    }
    r.people.forEach(p => {
      const px = p.x * w, py = p.y * h + (p.sit ? h * .01 : 0), bob = p.sit || RM ? 0 : Math.sin(t * 9 + p.ph) * .8 * u;
      x.fillStyle = lit ? "#2fb29c" : "#7ed36a"; x.beginPath(); x.ellipse(px, py + bob, 11 * u, 7 * u, 0, 0, 7); x.fill();
      x.fillStyle = lit ? "#cfeee6" : "#d9ffd0"; x.beginPath(); x.arc(px, py - 3.5 * u + bob, 6 * u, 0, 7); x.fill();
    });
    if (o.boxes) {
      x.lineWidth = Math.max(1, 1.5 * u); x.font = `500 ${Math.max(9, 10 * u * 1.1)}px "JetBrains Mono",monospace`; x.textBaseline = "bottom";
      r.people.forEach(p => {
        const px = p.x * w, py = p.y * h + (p.sit ? h * .01 : 0), bw = 30 * u, bh = 34 * u;
        x.strokeStyle = "#3fd8bd"; x.strokeRect(px - bw / 2, py - bh * .62, bw, bh);
        if (o.big) { const tx = (p.conf + Math.sin(t + p.ph) * .01).toFixed(2), tw = x.measureText(tx).width + 6; x.fillStyle = "rgba(63,216,189,.92)"; x.fillRect(px - bw / 2, py - bh * .62 - 12, tw, 12); x.fillStyle = "#04231d"; x.textAlign = "left"; x.fillText(tx, px - bw / 2 + 3, py - bh * .62 - 1); }
      });
      if (comp && o.eq) r.seats.forEach(s => {
        if (!s.on || (s.who && s.who.sit)) return;
        x.strokeStyle = "#ffb25b"; x.setLineDash([3 * u, 2 * u]); x.strokeRect(s.x * w - dw * .36, s.y * h - h * .088, dw * .72, h * .042); x.setLineDash([]);
        if (o.big && dw > 26) { x.fillStyle = "#ffb25b"; x.textAlign = "center"; x.fillText("PC", s.x * w, s.y * h - h * .092); }
      });
    }
    if (!lit) { x.fillStyle = "rgba(2,6,10,.28)"; x.fillRect(0, 0, w, h); }
    if (!RM && o.big) { const sy = ((t * .22) % 1) * h, g = x.createLinearGradient(0, sy - 30, 0, sy + 2); g.addColorStop(0, "rgba(63,216,189,0)"); g.addColorStop(1, "rgba(63,216,189,.13)"); x.fillStyle = g; x.fillRect(0, sy - 30, w, 32); }
    x.fillStyle = "rgba(233,239,246,.75)"; x.font = `500 ${Math.max(9, 11 * u * 1.1)}px "JetBrains Mono",monospace`; x.textBaseline = "top"; x.textAlign = "left";
    x.fillText(`CAM ${r.id} · IA`, 8 * u + 4, 8 * u + 3);
    x.textAlign = "right"; x.fillStyle = "#ffb25b"; x.fillText("SIMULACIÓN", w - 8 * u - 4, 8 * u + 3);
    if (!lit) { x.textAlign = "left"; x.fillStyle = "#b6f7a5"; x.fillText("INFRARROJO · luces apagadas", 8 * u + 4, h - 16 * u - 6); }
  }

  /* ---------- Interfaz ---------- */
  const sel = () => ROOMS.find(r => r.id === ST.sel);
  function buildRooms() {
    $("#rooms").innerHTML = ROOMS.map(r => `<button class="rm" data-id="${r.id}" aria-pressed="${r.id === ST.sel}">
      <canvas class="th" aria-hidden="true"></canvas>
      <div class="rmh"><b>${esc(r.n)}</b><span class="chip" data-f="est"></span></div>
      <div class="rmm"><span data-f="occ" class="mono"></span><span data-f="kw" class="mono"></span></div></button>`).join("");
    $$(".rm").forEach(b => b.onclick = () => { ST.sel = b.dataset.id; buildViewer(); actualizar(); });
  }
  function buildViewer() {
    const r = sel();
    $$(".rm").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.id === r.id)));
    $("#vTit").textContent = r.n;
    $("#vSub").textContent = (r.tipo === "aula" ? "Aula" : "Sala de cómputo") + " · capacidad " + r.cap;
    $("#cvBig").setAttribute("aria-label", `Vista simulada de ${r.n} con las personas detectadas`);
    $("#tEq").hidden = r.tipo !== "computo";
    $("#vInfo").innerHTML = `<div><dt>Personas</dt><dd data-i="p" class="mono"></dd></div><div><dt>Ocupación</dt><dd data-i="o" class="mono"></dd></div><div><dt>Potencia</dt><dd data-i="kw" class="mono"></dd></div><div><dt>Sin personas hace</dt><dd data-i="v" class="mono"></dd></div>${r.tipo === "computo" ? `<div><dt>Equipos encendidos</dt><dd data-i="pc" class="mono"></dd></div><div><dt>Sin usuario</dt><dd data-i="idle" class="mono"></dd></div>` : ""}<div><dt>Desperdicio hoy</dt><dd data-i="w" class="mono"></dd></div>`;
    $("#vCtl").innerHTML = `<div class="grp"><span class="lab">Luces</span><div class="seg" data-g="luz"><button data-v="1">Encendidas</button><button data-v="0">Apagadas</button></div></div>
      <div class="grp"><span class="lab">Climatización</span><div class="seg" data-g="clima"><button data-v="off">Apagado</button><button data-v="eco">Eco</button><button data-v="on">Normal</button></div></div>
      <div class="grp acts"><button class="btn ghost sm" data-s="salida">Simular salida del grupo</button><button class="btn ghost sm" data-s="llegada">Simular llegada de un grupo</button></div>`;
    $$("#vCtl [data-g]").forEach(g => $$("button", g).forEach(b => b.onclick = () => {
      const rr_ = sel(); rr_.porIA = false;
      if (g.dataset.g === "luz") rr_.luz = b.dataset.v === "1"; else rr_.clima = b.dataset.v;
      ST.recs = calcRecs(); actualizar();
    }));
    $$("#vCtl [data-s]").forEach(b => b.onclick = () => {
      const rr_ = sel();
      if (b.dataset.s === "salida") { if (rr_.people.length) { rr_.queueIn = 0; rr_.queueOut = rr_.people.length; rr_.fase = "libre"; rr_.prox = Math.round(R(30, 70)); rr_.dejar = { luz: true, clima: true }; } }
      else if (rr_.fase !== "clase" || rr_.people.length < rr_.cap * .5) { rr_.fase = "clase"; rr_.prox = null; rr_.t = Math.round(R(40, 70)); rr_.queueIn = Math.round(rr_.cap * R(.55, .85)) - rr_.people.length; if (rr_.queueIn < 1) rr_.queueIn = 1; }
      ST.recs = calcRecs(); actualizar();
    });
  }

  function patchRecs() {
    const box = $("#recs"), list = ST.recs || [];
    const have = new Map($$(".rec", box).map(e => [e.dataset.key, e]));
    $("#rCount").textContent = list.length ? list.length + " pendiente" + (list.length > 1 ? "s" : "") : "Todo en orden";
    $("#rCount").className = "chip " + (list.length ? "warn" : "ok");
    const nb = $("#nbIa"); nb.textContent = list.length; nb.hidden = !list.length;
    $("#bAll").disabled = !list.some(x => SEGURAS.includes(x.tipo));
    const empty = $(".empty", box);
    if (!list.length) { if (!empty) { box.innerHTML = '<p class="empty">No hay acciones pendientes. Los espacios están usando la energía acorde a su ocupación.</p>'; } return; }
    if (empty) empty.remove();
    const PL = ["Alta", "Media", "Baja"], PC = ["crit", "warn", "bl"];
    list.forEach((x, i) => {
      let e = have.get(x.key);
      if (!e) {
        e = document.createElement("article"); e.className = "rec"; e.dataset.key = x.key;
        e.innerHTML = `<div class="rh"><span class="chip pc"></span><b class="rt"></b></div><p class="rw"></p><div class="rf"><span class="rk mono"></span><span class="rc mono"></span><button class="btn pri sm" data-ap></button></div>`;
        $("[data-ap]", e).onclick = () => aplicar(e.dataset.key);
      }
      have.delete(x.key);
      const pc = $(".pc", e); pc.className = "chip pc " + PC[x.prio]; pc.textContent = PL[x.prio];
      $(".rt", e).textContent = x.tit; $(".rw", e).textContent = x.why;
      $(".rk", e).textContent = x.kw >= 0 ? `Ahorra ${f(x.kw, 1)} kW · ${mx(x.kw * TAR)}/h` : `Confort: +${f(-x.kw, 1)} kW`;
      $(".rc", e).textContent = "Confianza " + Math.round(x.conf * 100) + " %";
      $("[data-ap]", e).textContent = x.btn;
      if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
    });
    have.forEach(e => e.remove());
  }

  function actualizar() {
    if (!ROOMS.length) return;
    const tot = ROOMS.reduce((a, r) => a + r.people.length, 0), cap = ROOMS.reduce((a, r) => a + r.cap, 0);
    const pw = ROOMS.map(pot), totKw = pw.reduce((a, p) => a + p.t, 0);
    const wasteKw = ROOMS.reduce((a, r, i) => a + (vacia(r) ? pw[i].t : 0), 0);
    const vac = ROOMS.filter((r, i) => vacia(r) && pw[i].t > .05).length;
    const K = [
      ["Personas detectadas", tot, "", "de " + cap + " lugares en " + ROOMS.length + " espacios", ""],
      ["Espacios vacíos con consumo", vac, "", vac ? "Encendidos sin nadie" : "Ninguno por ahora", vac ? "alert" : "good"],
      ["Potencia sin personas", f(wasteKw, 1), "kW", f(totKw ? wasteKw / totKw * 100 : 0, 0) + " % del total de los espacios", wasteKw > 1 ? "alert" : ""],
      ["Desperdicio detectado hoy", f(ST.waste, 1), "kWh", mx(ST.waste * TAR) + " MXN", ""],
      ["Ahorro logrado por la IA", f(ST.ahorro, 1), "kWh", mx(ST.ahorro * TAR) + " MXN", "good"]
    ];
    const kp = $("#iKpis");
    kp.innerHTML = K.map(x => `<div class="kpi ${x[4]}"><span>${x[0]}</span><b>${x[1]}${x[2] ? `<small>${x[2]}</small>` : ""}</b><em>${x[3]}</em></div>`).join("");
    $$(".rm").forEach(b => {
      const r = ROOMS.find(q => q.id === b.dataset.id), p = pot(r), [cl, tx] = estado(r), ch = $('[data-f="est"]', b);
      ch.className = "chip " + cl; ch.textContent = tx;
      $('[data-f="occ"]', b).textContent = r.people.length + "/" + r.cap;
      const k = $('[data-f="kw"]', b); k.textContent = f(p.t, 1) + " kW"; k.className = "mono" + (vacia(r) && p.t > .05 ? " bad" : "");
    });
    const r = sel(), p = pot(r), set = (k, v) => { const e = $(`[data-i="${k}"]`); if (e) e.textContent = v; };
    set("p", r.people.length); set("o", Math.round(r.people.length / r.cap * 100) + " %"); set("kw", f(p.t, 1) + " kW");
    set("v", vacia(r) ? r.vacio + " min" : "—"); set("w", f(r.waste, 1) + " kWh");
    if (r.tipo === "computo") { set("pc", onN(r) + " de " + r.cap); set("idle", String(idleN(r))); }
    $$('#vCtl [data-g="luz"] button').forEach(b => b.setAttribute("aria-pressed", String((b.dataset.v === "1") === r.luz)));
    $$('#vCtl [data-g="clima"] button').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === r.clima)));
    patchRecs();
    if (parent !== window) parent.postMessage({ ci: "ia", personas: tot, cap, vacios: vac, wasteKwh: ST.waste, ahorroKwh: ST.ahorro, recs: (ST.recs || []).length }, "*");
    if (CI.dec && !$("#v-dec").hidden) CI.dec.renderIaTile();
  }

  /* ---------- Asistente conversacional ---------- */
  const say = (t, who) => { const d = document.createElement("div"); d.className = "m " + who; d.textContent = t; const ms = $("#ms"); ms.appendChild(d); ms.scrollTop = ms.scrollHeight; };
  function responder(q) {
    const t = nz(q), recs = ST.recs || [];
    const hit = ROOMS.find(r => t.includes(nz(r.n)) || new RegExp("\\b" + r.id.toLowerCase() + "\\b").test(t));
    if (/(aplica|ejecuta|hazlo|hazlas|haz todo)/.test(t) && /(todo|toda|segura|recomend)/.test(t)) {
      const n = aplicarSeguras(); return n ? `Listo: apliqué ${n} acción${n > 1 ? "es" : ""} segura${n > 1 ? "s" : ""} (apagado, modo eco y suspensión). Las reubicaciones y el refuerzo de ventilación los dejo para que tú decidas.` : "No hay acciones seguras pendientes.";
    }
    if (hit && !/(vacia|recomend)/.test(t)) {
      const p = pot(hit), n = hit.people.length;
      return `${hit.n}: ${n} persona${n === 1 ? "" : "s"} de ${hit.cap} (${Math.round(n / hit.cap * 100)} %). Consume ${f(p.t, 1)} kW (luces ${hit.luz ? "encendidas" : "apagadas"}, aire ${({ on: "normal", eco: "en eco", off: "apagado" })[hit.clima]}).` +
        (vacia(hit) ? ` Lleva ${hit.vacio} min sin gente${hit.prox != null ? " y su próxima clase es en " + hit.prox + " min" : ""}.` : "") + (hit.tipo === "computo" ? ` Hay ${onN(hit)} equipos encendidos y ${idleN(hit)} sin usuario.` : "") +
        (recs.find(x => x.r === hit) ? ` Recomendación: ${recs.find(x => x.r === hit).tit.toLowerCase()}.` : " No tengo recomendaciones para este espacio.");
    }
    if (/(vacia|vacio|libre|sin gente|sin personas|nadie)/.test(t)) {
      const v = ROOMS.filter(vacia);
      return v.length ? "Espacios vacíos: " + v.map(r => `${r.n} (${f(pot(r).t, 1)} kW, ${r.vacio} min)`).join("; ") + "." : "Todos los espacios tienen al menos una persona ahora mismo.";
    }
    if (/(llen|aforo|ocupad|saturad|mas gente)/.test(t)) {
      const o = [...ROOMS].sort((a, b) => b.people.length / b.cap - a.people.length / a.cap).slice(0, 3);
      return "Más ocupados: " + o.map(r => `${r.n} al ${Math.round(r.people.length / r.cap * 100)} %`).join(", ") + ".";
    }
    if (/(comput|pc|equipo)/.test(t)) {
      const c = ROOMS.filter(r => r.tipo === "computo");
      return "Cómputo: " + c.map(r => `${r.n} ${r.people.length} personas, ${idleN(r)} equipos sin usuario`).join("; ") + `. Suspenderlos ahorraría ${f(c.reduce((a, r) => a + idleN(r), 0) * (PCKW - .01), 1)} kW.`;
    }
    if (/(desperdic|donde.*(gasta|pierd)|mas consume|fuga)/.test(t)) {
      const w = [...ROOMS].sort((a, b) => b.waste - a.waste).slice(0, 3);
      return "Donde más se ha desperdiciado hoy: " + w.map(r => `${r.n} (${f(r.waste, 1)} kWh)`).join(", ") + `. En total son ${f(ST.waste, 1)} kWh, unos ${mx(ST.waste * TAR)}.`;
    }
    if (/(recomend|primero|prioridad|que hago|que debo|sugier)/.test(t)) {
      if (!recs.length) return "Por ahora nada urgente: el consumo de los espacios coincide con su ocupación.";
      return "Te sugiero, en orden: " + recs.slice(0, 3).map((x, i) => `${i + 1}) ${x.tit} (${x.kw >= 0 ? "ahorra " + f(x.kw, 1) + " kW" : "confort"})`).join("; ") + ".";
    }
    if (/(resumen|hoy|estado|como va|como estamos)/.test(t)) {
      const tot = ROOMS.reduce((a, r) => a + r.people.length, 0);
      return `Veo ${tot} personas en ${ROOMS.length} espacios. Hoy se desperdiciaron ${f(ST.waste, 1)} kWh (${mx(ST.waste * TAR)}) y la IA ya evitó ${f(ST.ahorro, 1)} kWh. Hay ${recs.length} ${recs.length === 1 ? "recomendación" : "recomendaciones"} pendiente${recs.length === 1 ? "" : "s"}.`;
    }
    if (/(privacidad|camara|rostro|video|imagen|dato)/.test(t)) return "Esto es una simulación: no hay cámara real ni imágenes guardadas. En una instalación real, la detección se haría en el propio dispositivo, contando siluetas sin identificar rostros ni guardar video.";
    return "Puedo decirte qué espacios están vacíos, dónde se desperdicia más, el estado de un aula (por ejemplo «Aula 102» o «Cómputo 2»), qué hacer primero o aplicar las acciones seguras. Prueba con una de las sugerencias de abajo.";
  }

  function initChat() {
    const ch = ["¿Qué espacios están vacíos?", "¿Dónde se desperdicia más?", "¿Qué hago primero?", "Resumen de hoy", "Aplica las acciones seguras", "Estado del Aula 102"];
    $("#cc").innerHTML = ch.map(c => `<button type="button">${esc(c)}</button>`).join("");
    const go = q => { if (!q.trim()) return; say(q, "u"); setTimeout(() => say(responder(q), "b"), 250); };
    $$("#cc button").forEach(b => b.onclick = () => go(b.textContent));
    $("#cf").onsubmit = e => { e.preventDefault(); const i = $("#ct"); go(i.value); i.value = ""; };
    say("Estoy viendo las aulas y salas de cómputo. Pregúntame lo que quieras o aplica mis recomendaciones.", "b");
  }

  /* ---------- Arranque ---------- */
  let visible = false, lastT = performance.now(), lastTh = 0, lastBig = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    if (now - lastBig > 33) { lastBig = now; const r = sel(); if (r) draw(r, $("#cvBig"), { big: true, boxes: ST.boxes, heat: ST.heat, eq: ST.eq }); }
    if (now - lastTh > 250) { lastTh = now; $$(".rm").forEach(b => draw(ROOMS.find(q => q.id === b.dataset.id), $(".th", b), { boxes: true, eq: true })); }
  }

  function init() {
    ROOMS = DEF.map(mk);
    const W0 = { A101: .8, A102: 3.6, A204: 1.9, A205: .6, C1: 1.4, C2: 4.4, C3: 1.1, C4: 1.2 };
    ROOMS.forEach(r => r.waste = W0[r.id] || 0);
    ST.waste = ROOMS.reduce((a, r) => a + r.waste, 0);
    ROOMS.forEach(r => {
      const i = INIT[r.id]; r.fase = i.fase; r.t = i.t || 0; r.prox = i.prox == null ? null : i.prox; r.vacio = i.vacio || 0;
      if (i.n) sentarInicial(r, i.n);
      if (i.idle) shuffle(libres(r)).slice(0, i.idle).forEach(s => s.on = true);
    });
    buildRooms(); buildViewer(); initChat();
    $("#tBox").onclick = e => { ST.boxes = !ST.boxes; e.currentTarget.setAttribute("aria-pressed", String(ST.boxes)); };
    $("#tHeat").onclick = e => { ST.heat = !ST.heat; e.currentTarget.setAttribute("aria-pressed", String(ST.heat)); };
    $("#tEq").onclick = e => { ST.eq = !ST.eq; e.currentTarget.setAttribute("aria-pressed", String(ST.eq)); };
    $("#bAll").onclick = () => { const n = aplicarSeguras(); say(n ? `Apliqué ${n} acción${n > 1 ? "es" : ""} segura${n > 1 ? "s" : ""}.` : "No hay acciones seguras pendientes.", "b"); };
    ST.recs = calcRecs(); actualizar();
    setInterval(() => { const n = performance.now(); fisica(Math.min(.25, (n - lastT) / 1000)); lastT = n; }, 100);
    setInterval(minuto, 1000);
    requestAnimationFrame(frame);
  }

  CI.ia = {
    init, setVisible(v) { visible = v; if (v) { lastBig = lastTh = 0; } },
    stats() {
      if (!ROOMS.length) return null;
      const pw = ROOMS.map(pot);
      return { totKw: pw.reduce((a, p) => a + p.t, 0), wasteKw: ROOMS.reduce((a, r, i) => a + (vacia(r) ? pw[i].t : 0), 0), wasteKwh: ST.waste, ahorroKwh: ST.ahorro };
    }
  };
})();
