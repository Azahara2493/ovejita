"use strict";
/* ---------- Datos ---------- */
const KEY = "ovejita.v1";
const PREGUNTAS = [
  "¿Cómo te gusta que te diga?",
  "¿Qué te hace sentir escuchada de verdad?",
  "¿Qué cosas te molestan que te digan cuando estás mal?",
  "¿Qué te reconforta, aunque sea un poquito?",
  "¿En qué momentos del día se te hace más pesado?",
  "¿Cómo quieres que sea la app cuando estás en el trabajo?",
  "¿Qué música o sonidos te hacen bien?",
  "¿Qué de tu fe te sostiene más?",
  "¿Qué te hace sonreír, aunque sea por un rato?",
  "¿Qué te gustaría que recordara siempre de ti?",
  "¿Hay algo más que quieras contarme?"
];
const GUIA = {
  miedo: {
    refs: ["Isaías 41:10", "Isaías 43:1-2", "Juan 14:27", "Salmo 46:1-3", "1 Pedro 5:7", "Filipenses 4:6-7"],
    frases: ["Aquí estoy contigo. El miedo pesa, y está bien que lo sientas.", "No tienes que sostener todo sola."]
  },
  decepción: {
    refs: ["2 Corintios 4:8-9", "Isaías 49:15-16", "Mateo 11:28-30", "Juan 14:1"],
    frases: ["Duele cuando algo o alguien no es como esperabas. Lo que sientes tiene sentido.", "No tienes que fingir que no duele."]
  },
  cansancio: {
    refs: ["Mateo 11:28-30", "Isaías 40:29-31", "2 Corintios 12:9", "Gálatas 6:9"],
    frases: ["Llevas mucho encima. Está bien estar cansada.", "Puedes soltar un momento. Aquí te acompaño."]
  },
  tristeza: {
    refs: ["Mateo 5:4", "Juan 16:22", "Apocalipsis 21:4", "Isaías 61:1", "Salmo 34:18-19"],
    frases: ["Puedes estar triste sin explicar por qué. Aquí te escucho.", "Tu tristeza también es escuchada."]
  },
  enojo: {
    refs: ["Efesios 4:26-27", "Santiago 1:19-20", "Proverbios 15:1", "Marcos 3:5"],
    frases: ["Tu enojo dice que algo te importa. Es válido.", "Puedes sentirlo todo, sin prisa."]
  },
  duda: {
    refs: ["Santiago 1:5-6", "Marcos 9:24", "Proverbios 3:5-6", "Juan 20:27-29", "Mateo 14:30-31"],
    frases: ["Dudar también es parte del camino. No tienes que tener todas las respuestas hoy.", "Aquí no hace falta estar segura de nada."]
  }
};

const WORKER_URL = "https://ovejita.vane-r2457.workers.dev";
const vacio = () => ({ survey: { done: false, answers: [] }, citas: [], vistos: {}, chat: [], cfg: {} });
let S = cargar();
function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.survey && Array.isArray(d.citas)) return Object.assign(vacio(), d);
  } catch (e) {}
  return vacio();
}
function guardar(sinSync) {
  if (!sinSync) S.ts = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast("No pude guardar en este teléfono"); }
  if (!sinSync) programarSync();
}
/* ---------- Sincronización entre aparatos ---------- */
let syncT = null, estadoSync = "";
const hayDatos = () => !!((S.survey.answers || []).some(Boolean) || S.citas.length || (S.chat || []).length);
const datosSync = () => { const d = Object.assign({}, S); delete d.cfg; d.chat = (S.chat || []).slice(-200); return d; };
async function llamar(accion, extra) {
  const r = await fetch(WORKER_URL, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ code: S.cfg.code, action: accion }, extra || {})) });
  if (r.status === 401) { S.cfg.code = ""; guardar(true); throw new Error("codigo"); }
  if (!r.ok) throw new Error("http");
  return r.json();
}
function programarSync() {
  if (!WORKER_URL || !S.cfg || !S.cfg.code) return;
  clearTimeout(syncT); syncT = setTimeout(subir, 2000);
}
async function subir() {
  if (!WORKER_URL || !S.cfg.code || !navigator.onLine || !hayDatos()) return;
  try { await llamar("put", { data: datosSync() }); estadoSync = "ok"; } catch (e) { estadoSync = "error"; }
}
async function sincronizar(manual) {
  if (!WORKER_URL || !S.cfg || !S.cfg.code || !navigator.onLine) return false;
  try {
    const d = (await llamar("get")).data;
    if (d && (!hayDatos() || (d.ts || 0) > (S.ts || 0))) {
      const cfg = S.cfg; S = Object.assign(vacio(), d, { cfg }); guardar(true); estadoSync = "ok"; return true;
    }
    if (hayDatos() && (!d || (S.ts || 0) > (d.ts || 0))) { if (!S.ts) { S.ts = Date.now(); guardar(true); } await subir(); }
    else estadoSync = "ok";
  } catch (e) {
    estadoSync = "error";
    if (manual) toast(e.message === "codigo" ? "El código no coincide" : "No pude sincronizar ahora");
  }
  return false;
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- Utilidades ---------- */
const $app = document.getElementById("app");
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  kids.flat().forEach(c => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
  return el;
}
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 2400);
}
const oveja = (n, tam) => h("img", { class: "oveja " + (tam || ""), src: "" + n + ".png", alt: "", draggable: "false" });
const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const nombre = () => { const t = (S.survey.answers[0] || "").split(/[,.;:\n!?]/)[0].trim(); return t.length > 22 ? t.slice(0, 22).trim() : t; };
const esc = fn => () => fn();

/* ---------- Navegación (el botón atrás de Android funciona) ---------- */
let pantalla = "menu", params = {};
function ir(nombre_, p, reemplazar) {
  pantalla = nombre_; params = p || {};
  const st = { s: pantalla, p: params };
  if (reemplazar) history.replaceState(st, ""); else history.pushState(st, "");
  pintar();
}
window.addEventListener("popstate", e => {
  const st = e.state;
  if (st) { pantalla = st.s; params = st.p || {}; } else { pantalla = "menu"; params = {}; }
  pintar();
});
function pintar() {
  const vistas = { menu, encuesta, sobreti, guia, resultado, citas, hablar, codigo };
  $app.replaceChildren((vistas[pantalla] || menu)());
  window.scrollTo(0, 0);
}
const volver = () => h("button", { class: "volver", onclick: () => history.back() }, "‹ Volver");

/* ---------- Menú ---------- */
function opcion(ico, titulo, sub, fn) {
  return h("button", { class: "opcion", onclick: fn },
    h("span", { class: "ico" }, ico), h("span", {}, titulo, h("small", {}, sub)));
}
function menu() {
  const n = nombre();
  return h("section", { class: "pantalla centro" },
    oveja("bienvenida", "g"),
    h("h1", {}, n ? "Hola, " + n : "Hola"),
    h("p", { class: "suave" }, "Aquí estoy."),
    h("div", { class: "menu" },
      opcion("💬", "Hablar con la ovejita", "Aquí te escucho", () => ir("hablar")),
      opcion("📖", "Mis citas", "Las que guardaste", () => ir("citas")),
      opcion("🤍", "Necesito una palabra", "Cuando tú quieras", () => ir("guia")),
      opcion("🐑", "Sobre ti", "Lo que me has contado", () => ir("sobreti"))),
    WORKER_URL && h("div", { class: "pie" },
      S.cfg && S.cfg.code
        ? h("button", { class: "btn txt chico", onclick: async () => { await sincronizar(true); if (estadoSync === "ok") toast("Todo al día 💜"); pintar(); } },
            estadoSync === "error" ? "Sin sincronizar · reintentar" : "☁ Tus aparatos están conectados")
        : h("button", { class: "btn txt chico", onclick: () => ir("codigo", { dest: "menu" }) }, "Conectar con mi código")));
}

/* ---------- Encuesta ---------- */
function encuesta() {
  let i = Math.min(Math.max(params.i || 0, 0), PREGUNTAS.length - 1);
  const ans = S.survey.answers;
  const ta = h("textarea", { rows: 5, placeholder: "Escribe con calma…", "aria-label": PREGUNTAS[i] });
  ta.value = ans[i] || "";
  const fin = () => { S.survey.done = true; guardar(); toast("Gracias por contarme 💜"); ir("menu", {}, true); };
  const salvar = () => { ans[i] = ta.value.trim(); S.survey.answers = ans; guardar(); };
  const sig = () => { salvar(); i < PREGUNTAS.length - 1 ? ir("encuesta", { i: i + 1 }, true) : fin(); };
  const atras = () => { salvar(); ir("encuesta", { i: i - 1 }, true); };
  return h("section", { class: "pantalla centro" },
    oveja("escuchando", "m"),
    h("p", { class: "suave chico" }, i === 0 ? "Quiero conocerte un poquito. Puedes omitir lo que quieras." : "Pregunta " + (i + 1) + " de " + PREGUNTAS.length),
    h("div", { class: "puntos" }, PREGUNTAS.map((_, k) => h("span", { class: "punto " + (k === i ? "on" : (ans[k] ? "hecho" : "")) }))),
    h("div", { class: "pregunta" }, PREGUNTAS[i]),
    ta,
    h("div", { class: "fila" },
      i > 0 && h("button", { class: "btn sec", onclick: atras }, "Atrás"),
      h("button", { class: "btn sec", onclick: () => { ta.value = ""; sig(); } }, "Omitir"),
      h("button", { class: "btn", onclick: sig }, i === PREGUNTAS.length - 1 ? "Listo" : "Siguiente")),
    h("button", { class: "btn txt chico", onclick: () => { salvar(); fin(); } }, "Seguir después"),
    WORKER_URL && !(S.cfg && S.cfg.code) && h("button", { class: "btn txt chico", onclick: () => { salvar(); ir("codigo", { dest: "menu" }); } }, "Ya la uso en otro aparato"));
}

function sobreti() {
  const ans = S.survey.answers;
  return h("section", { class: "pantalla" },
    h("div", { class: "barra" }, volver()),
    h("div", { class: "centro", style: "display:flex;flex-direction:column;align-items:center" }, oveja("abrazo", "m"), h("h2", {}, "Sobre ti"),
      h("p", { class: "suave chico" }, "Toca cualquier respuesta para escribirla o cambiarla.")),
    PREGUNTAS.map((q, i) => h("div", { class: "item resp", role: "button", tabindex: 0, style: "cursor:pointer",
      onclick: () => ir("encuesta", { i }) },
      h("div", { class: "q" }, q),
      ans[i] ? h("div", { class: "a" }, ans[i]) : h("div", { class: "a vacio" }, "Sin responder"))),
    h("div", { class: "pie" },
      h("p", { class: "suave chico" }, "Copia de seguridad (solo si cambias de celular):"),
      h("div", { class: "fila", style: "margin:0" },
        h("button", { class: "btn txt chico", onclick: exportar }, "Guardar copia"),
        h("label", { class: "btn txt chico", style: "cursor:pointer" }, "Restaurar",
          h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: importar })))));
}

/* ---------- Guía (solo cuando ella la pide) ---------- */
function guia() {
  return h("section", { class: "pantalla centro" },
    h("div", { class: "barra", style: "width:100%" }, volver()),
    oveja("acompanando", "m"),
    h("h2", {}, "¿Cómo te sientes?"),
    h("p", { class: "suave chico" }, "Te doy una cita para que la busques en tu Biblia."),
    h("div", { class: "emociones" }, Object.keys(GUIA).map(e =>
      h("button", { class: "emo", onclick: () => elegir(e, false) }, e[0].toUpperCase() + e.slice(1)))));
}
function elegir(e, reemplazar) {
  const g = GUIA[e];
  let vistos = (S.vistos[e] || []).filter(i => i < g.refs.length);
  if (vistos.length >= g.refs.length) vistos = [];
  const libres = g.refs.map((_, i) => i).filter(i => !vistos.includes(i));
  const k = libres[Math.floor(Math.random() * libres.length)];
  S.vistos[e] = vistos.concat(k); guardar();
  const f = g.frases[Math.floor(Math.random() * g.frases.length)];
  ir("resultado", { e, ref: g.refs[k], frase: f }, reemplazar);
}
function resultado() {
  const { e, ref, frase } = params;
  return h("section", { class: "pantalla centro" },
    h("div", { class: "barra", style: "width:100%" }, volver()),
    oveja("abrazo", "m"),
    h("div", { class: "tarjeta" },
      h("p", { class: "suave chico", style: "margin:0" }, "Búscala en tu Biblia"),
      h("div", { class: "cita-ref" }, ref),
      h("p", { class: "frase" }, frase)),
    h("div", { class: "fila" },
      h("button", { class: "btn", onclick: () => agregar(ref, "") }, "Guardar en Mis citas"),
      h("button", { class: "btn sec", onclick: () => elegir(e, true) }, "Otra")));
}

/* ---------- Mis citas ---------- */
function agregar(ref, nota) {
  ref = ref.trim();
  if (!ref) { toast("Escribe la cita primero"); return false; }
  if (S.citas.some(c => norm(c.ref) === norm(ref))) { toast("Ya está en Mis citas"); return false; }
  S.citas.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ref, nota: (nota || "").trim(), fav: false, ts: Date.now() });
  guardar(); toast("Guardada 💜"); return true;
}
function citas() {
  const lista = [...S.citas].sort((a, b) => (b.fav - a.fav) || (b.ts - a.ts));
  const iRef = h("input", { type: "text", placeholder: "Cita, por ejemplo: Juan 3:16", "aria-label": "Cita" });
  const iNota = h("textarea", { rows: 2, placeholder: "Una nota, si quieres (opcional)", "aria-label": "Nota" });
  const sorteo = h("div");
  const azar = () => {
    if (!S.citas.length) return;
    const c = S.citas[Math.floor(Math.random() * S.citas.length)];
    sorteo.replaceChildren(h("div", { class: "destacada" }, oveja("leyendo", "m"),
      h("div", { class: "cita-ref", style: "font-size:26px" }, c.ref),
      c.nota && h("p", { class: "suave" }, c.nota)));
  };
  return h("section", { class: "pantalla" },
    h("div", { class: "barra" }, volver()),
    h("div", { class: "centro", style: "display:flex;flex-direction:column;align-items:center" }, oveja("leyendo", "m"), h("h2", {}, "Mis citas")),
    h("div", { class: "tarjeta", style: "margin-bottom:16px" },
      iRef, h("div", { style: "height:10px" }), iNota,
      h("div", { class: "fila" }, h("button", { class: "btn", onclick: () => { if (agregar(iRef.value, iNota.value)) pintar(); } }, "Guardar"))),
    S.citas.length > 1 && h("div", { class: "fila", style: "margin:0 0 6px" }, h("button", { class: "btn sec", onclick: azar }, "Releer una al azar")),
    sorteo,
    lista.length ? lista.map(itemCita) : h("p", { class: "suave centro", style: "text-align:center" }, "Aquí aparecerán las citas que guardes."));
}
function itemCita(c) {
  const caja = h("div", { class: "item" + (c.fav ? " fav" : "") });
  const vista = () => {
    let borrar = false;
    const bBorrar = h("button", { class: "mini", onclick: () => {
      if (!borrar) { borrar = true; bBorrar.textContent = "¿Seguro?"; bBorrar.classList.add("peligro"); setTimeout(() => { borrar = false; bBorrar.textContent = "Quitar"; bBorrar.classList.remove("peligro"); }, 3000); return; }
      S.citas = S.citas.filter(x => x.id !== c.id); guardar(); pintar();
    } }, "Quitar");
    caja.className = "item" + (c.fav ? " fav" : "");
    caja.replaceChildren(
      h("div", { class: "ref" }, (c.fav ? "★ " : "") + c.ref),
      c.nota && h("div", { class: "nota" }, c.nota),
      h("div", { class: "acciones" },
        h("button", { class: "mini", onclick: () => { c.fav = !c.fav; guardar(); pintar(); } }, c.fav ? "Quitar ★" : "★ Favorita"),
        h("button", { class: "mini", onclick: editar }, "Editar nota"),
        bBorrar));
  };
  const editar = () => {
    const ta = h("textarea", { rows: 3, placeholder: "Tu nota…" }); ta.value = c.nota || "";
    caja.replaceChildren(h("div", { class: "ref" }, c.ref), ta,
      h("div", { class: "acciones" },
        h("button", { class: "mini", onclick: () => { c.nota = ta.value.trim(); guardar(); vista(); } }, "Guardar"),
        h("button", { class: "mini", onclick: vista }, "Cancelar")));
    ta.focus();
  };
  vista();
  return caja;
}



/* ---------- Código (conecta tus aparatos) ---------- */
function codigo(dest) {
  dest = dest || params.dest || "menu";
  const ic = h("input", { type: "text", placeholder: "Tu código", autocomplete: "off", autocapitalize: "off", "aria-label": "Código" });
  const ok = async () => {
    const v = ic.value.trim(); if (!v) return;
    S.cfg = S.cfg || {}; S.cfg.code = v; guardar(true);
    toast("Conectando…");
    const cambio = await sincronizar(true);
    if (!S.cfg.code) { pintar(); return; }
    toast(cambio ? "Traje tus datos 💜" : "Conectada 💜");
    if (!S.survey.done && hayDatos()) S.survey.done = true;
    ir(dest, {}, true);
  };
  return h("section", { class: "pantalla centro" },
    h("div", { class: "barra", style: "width:100%" }, volver()),
    oveja("acompanando", "m"),
    h("h2", {}, "Tu código"),
    h("p", { class: "suave chico" }, "Con el mismo código, tus datos son los mismos en cada aparato."),
    h("div", { class: "tarjeta" }, ic, h("div", { class: "fila" }, h("button", { class: "btn", onclick: ok }, "Conectar"))));
}

/* ---------- Hablar con la ovejita ---------- */
const perfilTexto = () => PREGUNTAS.map((q, i) => S.survey.answers[i] ? q + " " + S.survey.answers[i] : "").filter(Boolean).join("\n");
function hablar() {
  S.chat = S.chat || []; S.cfg = S.cfg || {};
  if (!WORKER_URL) {
    return h("section", { class: "pantalla centro" },
      h("div", { class: "barra", style: "width:100%" }, volver()),
      oveja("durmiendo", "m"),
      h("h2", {}, "Todavía no estoy conectada"),
      h("p", { class: "suave" }, "Falta un último paso para que pueda responderte. Ya casi."));
  }
  if (!S.cfg.code) return codigo("hablar");
  const lista = h("div", { class: "chat" });
  const ta = h("textarea", { rows: 2, placeholder: "Escribe con calma…", "aria-label": "Mensaje" });
  const btn = h("button", { class: "btn", onclick: enviar }, "Enviar");
  ta.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && window.matchMedia("(hover: hover) and (pointer: fine)").matches) { e.preventDefault(); enviar(); }
  });
  const burbuja = m => h("div", { class: "burbuja " + (m.role === "user" ? "yo" : "ella") }, m.content);
  const abajo = () => setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 30);
  const pintarChat = () => {
    lista.replaceChildren(...(S.chat.length ? S.chat.map(burbuja)
      : [h("p", { class: "suave centro chico", style: "text-align:center" }, "Cuéntame lo que quieras. Aquí te escucho.")]));
    abajo();
  };
  let ocupado = false;
  async function enviar() {
    const t = ta.value.trim(); if (!t || ocupado) return;
    if (!navigator.onLine) { toast("No hay señal. Tu mensaje se queda aquí."); return; }
    ocupado = true; btn.disabled = true;
    S.chat.push({ role: "user", content: t }); guardar(); ta.value = ""; pintarChat();
    lista.append(h("div", { class: "burbuja ella pensando" }, "…")); abajo();
    try {
      const r = await fetch(WORKER_URL, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: S.cfg.code, messages: S.chat.slice(-20), perfil: perfilTexto() }) });
      if (r.status === 401) { S.cfg.code = ""; guardar(); throw new Error("codigo"); }
      if (!r.ok) throw new Error("http");
      const d = await r.json(); if (!d.text) throw new Error("vacio");
      S.chat.push({ role: "assistant", content: d.text }); guardar();
    } catch (e) {
      S.chat.pop(); guardar(); ta.value = t;
      toast(e.message === "codigo" ? "El código no coincide" : "No pude responder ahora. Tu mensaje sigue aquí.");
      if (e.message === "codigo") { pintar(); return; }
    }
    ocupado = false; btn.disabled = false; pintarChat();
  }
  const nueva = () => { if (!S.chat.length) return; S.chat = []; guardar(); pintarChat(); toast("Conversación nueva"); };
  setTimeout(pintarChat, 0);
  return h("section", { class: "pantalla" },
    h("div", { class: "barra" }, volver(), h("button", { class: "btn txt chico", onclick: nueva }, "Empezar de nuevo")),
    h("div", { class: "centro", style: "display:flex;justify-content:center" }, oveja("escuchando", "m")),
    lista,
    h("div", { class: "compositor" }, ta, btn));
}

/* ---------- Respaldo ---------- */
function exportar() {
  const f = new Date(); const p = n => String(n).padStart(2, "0");
  const nombreArchivo = `ovejita-respaldo-${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}.json`;
  const blob = new Blob([JSON.stringify(Object.assign({}, S, { cfg: {} }), null, 2)], { type: "application/json" });
  const a = h("a", { href: URL.createObjectURL(blob), download: nombreArchivo });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("Respaldo guardado en Descargas");
}
function importar(ev) {
  const file = ev.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!d || !d.survey || !Array.isArray(d.citas)) throw 0;
      const cfg = S.cfg; S = Object.assign(vacio(), d, { cfg }); guardar(); toast("Respaldo restaurado 💜"); ir("menu", {}, true);
    } catch (e) { toast("Ese archivo no parece un respaldo"); }
  };
  r.readAsText(file); ev.target.value = "";
}

/* ---------- Inicio ---------- */
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
if (!S.survey.done) { pantalla = "encuesta"; params = { i: 0 }; }
history.replaceState({ s: pantalla, p: params }, "");
pintar();
async function alAbrir() {
  const cambio = await sincronizar(false);
  if (cambio) {
    const ae = document.activeElement, escribiendo = ae && (ae.tagName === "TEXTAREA" || ae.tagName === "INPUT");
    if (pantalla === "encuesta" && S.survey.done) ir("menu", {}, true);
    else if (pantalla === "codigo") ir("menu", {}, true);
    else if (!escribiendo) { const y = window.scrollY; pintar(); window.scrollTo(0, y); }
  } else if (pantalla === "menu") pintar();
}
alAbrir();
document.addEventListener("visibilitychange", () => { if (!document.hidden) alAbrir(); });
