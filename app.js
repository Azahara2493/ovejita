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
  "¿Hay algo más que quieras contarme?",
  "¿Quiénes son tus amistades más cercanas? Cuéntame un poquito de ellas.",
  "¿Qué haces en tu tiempo libre? ¿Qué hobbies te gustan?",
  "¿Qué películas o series te gustan?",
  "¿Qué artistas o canciones escuchas últimamente?"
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
const vacio = () => ({ survey: { done: false, answers: [] }, citas: [], vistos: {}, chat: [], notas: [], recs: [], clave: null, cfg: {} });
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
  tecladoActivo = null;
  if (bloqueado) { $app.replaceChildren(pantallaBloqueo()); window.scrollTo(0, 0); return; }
  const vistas = { menu, encuesta, sobreti, guia, resultado, citas, hablar, codigo, clave, recs };
  $app.replaceChildren((vistas[pantalla] || menu)());
  window.scrollTo(0, 0);
}
const volver = () => h("button", { class: "volver", onclick: () => { if (window.speechSynthesis) speechSynthesis.cancel(); history.back(); } }, "‹ Volver");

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
      opcion("⭐", "Recomendaciones", "Pelis, música y libros", () => ir("recs")),
      opcion("🤍", "Necesito una palabra", "Cuando tú quieras", () => ir("guia")),
      opcion("🐑", "Sobre ti", "Lo que me has contado", () => ir("sobreti"))),
    h("div", { class: "pie" },
      h("button", { class: "btn txt chico", onclick: () => ir("clave") }, tienePin() ? "🔒 Clave activada" : "🔒 Poner clave"),
      h("p", { class: "suave chico", style: "margin:4px 0 0;opacity:.6" }, "Ovejita " + VERSION),
      WORKER_URL && (S.cfg && S.cfg.code
        ? h("button", { class: "btn txt chico", onclick: async () => { await sincronizar(true); if (estadoSync === "ok") toast("Todo al día 💜"); pintar(); } },
            estadoSync === "error" ? "Sin sincronizar · reintentar" : "☁ Tus aparatos están conectados")
        : h("button", { class: "btn txt chico", onclick: () => ir("codigo", { dest: "menu" }) }, "Conectar con mi código"))));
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
    (S.notas || []).length > 0 && h("div", { class: "notas" },
      h("h3", {}, "Lo que he ido aprendiendo de ti"),
      h("p", { class: "suave chico" }, "Puedes borrar lo que no quieras que recuerde."),
      S.notas.map((n, i) => h("div", { class: "item fila-nota" }, h("span", {}, n),
        h("button", { class: "mini peligro", onclick: () => { S.notas.splice(i, 1); guardar(); pintar(); } }, "Borrar")))),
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
const perfilTexto = () => {
  const r = PREGUNTAS.map((q, i) => S.survey.answers[i] ? q + " " + S.survey.answers[i] : "").filter(Boolean).join("\n");
  const n = (S.notas || []).length ? "Cosas que ha ido contando en el chat:\n- " + S.notas.join("\n- ") : "";
  const est = "Estilo: a ella le gustan los emojis. Usa algunos en tus respuestas (1 a 3, suaves y variados: 💜 🌸 ✨ 🫶 😊) cuando el ambiente es cálido o ligero; cuando está muy mal, solo uno suave o ninguno. Recomendaciones: si ella te pide guardar una película, música (canción, artista o disco) o libro, confirma con una frase corta y añade al final, en una línea aparte, <<guardar: tipo | título | detalle breve>> con tipo peli, musica o libro (una etiqueta por cada cosa). Se guardan en la sección Recomendaciones del menú. Si te pide guardar algo, SIEMPRE pon la etiqueta <<guardar: ...>> en esa misma respuesta (con el título que se mencionó en la conversación, aunque lo haya dicho ella); nunca prometas guardarlo \"después\" ni digas que no puedes. Cada vez que TÚ recomiendes una película, canción, artista o libro, añade también, en línea aparte, <<sugerido: tipo | título | autor o artista>> (no se le muestra; es para que recuerdes lo que ya le recomendaste). IMPORTANTE: tú solo ves los últimos mensajes de la conversación, no todos. Si ella dice que le recomendaste o dijiste algo y no lo ves, NO lo niegues ni digas que no aparece: créele, di con naturalidad que seguramente quedó más atrás en la conversación, y sigue desde lo que ella te cuente (pregúntale el título si lo necesitas). Nunca la hagas dudar de lo que recuerda ni de lo que vio. La app SÍ tiene la sección \"Mis citas\" (menú principal) para guardar citas bíblicas. Si ella te pide guardar o registrar una cita bíblica, añade al final, en línea aparte, <<cita: Libro cap:vers | texto o nota que ELLA escribió, si lo pegó>> por cada una, y confirma con una frase corta que quedó en Mis citas. Tú no escribes el texto de los versículos: solo guardas la referencia y, si ella pegó el texto de su Biblia, ese mismo texto como nota. Nunca digas que no existe esa sección ni que no puedes guardarlas. PRIORIDAD MÁXIMA (anula cualquier regla anterior o nota de contexto que diga que no quiere consejos o soluciones): cuando ella te pida tu opinión, un consejo, cómo proceder, qué puede significar algo, o que la prepares o le armes un plan para una situación, HAZLO de verdad. No respondas con \"no puedo hacer eso\" ni la devuelvas a \"¿cómo te sientes?\". Háblale como una amiga cercana y sensata: opina con franqueza y con criterio propio, da 2 o 3 opciones concretas (por ejemplo qué decir y qué evitar, o cómo prepararse para los escenarios que ella teme, incluido el peor), y si algo puede significar varias cosas dilo con honestidad, sin diagnosticarla. Sabes solo su versión, así que no tomes partido a ciegas ni le des siempre la razón: una buena amiga también dice con cariño lo que quizá no quiere oír. La decisión final es de ella. Sin sermones, sin mandarla a terapia cada vez, sin \"oye\", sin \"ya pasará\". Si no te pide consejo y solo se desahoga, sigue escuchándola; si dudas, ofrécele con naturalidad tu opinión (por ejemplo: \"¿quieres que te diga cómo lo veo yo?\"). Responde de forma completa pero sin pasarte de unas 10 frases. BÚSQUEDA WEB: tienes una herramienta de búsqueda en internet. Úsala siempre que ella tenga una duda sobre una película, serie, estreno, reparto, final, dónde verla, reseñas, o cualquier dato actual que no sepas con seguridad, y di solo lo que encuentres, sin enlaces. Nunca digas que no puedes buscar en internet: si la búsqueda no responde, dile con naturalidad que hoy no pudiste consultarlo y contesta con lo que sabes, aclarando que puede estar desactualizado.";
  const sg = (S.sug || []).length ? "Cosas que ya le has recomendado antes (aunque ya no veas ese mensaje):\n- " + S.sug.slice(-20).map(x => x.tipo + ": " + x.titulo + (x.aut ? " (" + x.aut + ")" : "")).join("\n- ") : "";
  return [est, sg, n, r].filter(Boolean).join("\n\n");
};
function agregarNotas(ns) {
  S.notas = S.notas || [];
  (ns || []).forEach(n => {
    n = String(n).trim().slice(0, 160); if (n.length < 3) return;
    const k = norm(n); if (S.notas.some(x => norm(x) === k)) return;
    S.notas.push(n);
  });
  if (S.notas.length > 40) S.notas = S.notas.slice(-40);
}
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
  const puntaje = v => (/natural|neural|online/i.test(v.name) ? 6 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/es[-_](PE|MX|US|419|CO|AR)/i.test(v.lang) ? 1 : 0) - (/espeak|compact/i.test(v.name) ? 5 : 0);
  const voces = () => (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => /^es/i.test(v.lang)).sort((a, b) => puntaje(b) - puntaje(a));
  const vozElegida = () => { const vs = voces(); let u = ""; try { u = localStorage.getItem("ovejita.vozn") || ""; } catch (e) {} return vs.find(v => v.voiceURI === u) || vs[0]; };
  const hablar = (t, b) => {
    const ss = window.speechSynthesis;
    if (!ss) { toast("Tu celular no tiene voz disponible"); return; }
    const activa = ss.speaking && b.classList.contains("sonando");
    ss.cancel(); document.querySelectorAll(".oir.sonando").forEach(x => { x.classList.remove("sonando"); x.textContent = "🔊"; });
    if (activa) return;
    const u = new SpeechSynthesisUtterance(t.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "").replace(/\s+/g, " ").trim());
    const v = vozElegida();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = "es-PE";
    u.rate = 0.95;
    const fin = () => { b.classList.remove("sonando"); b.textContent = "🔊"; };
    u.onend = fin; u.onerror = fin;
    b.classList.add("sonando"); b.textContent = "⏹";
    ss.speak(u);
  };
  const burbuja = m => {
    if (m.role === "user") return h("div", { class: "burbuja yo" }, m.content);
    const b = h("button", { class: "oir", type: "button", "aria-label": "Escuchar esta respuesta" }, "🔊");
    b.onclick = () => hablar(m.content, b);
    return h("div", { class: "burbuja ella" }, m.content, h("div", { class: "oir-w" }, b));
  };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, base = "";
  const micBtn = h("button", { class: "btn sec mic", type: "button", "aria-label": "Hablar" }, "🎤");
  const pararMic = () => { if (rec) { try { rec.stop(); } catch (e) {} } };
  micBtn.onclick = () => {
    if (!SR) { toast("Este navegador no tiene dictado. Prueba desde Chrome."); return; }
    if (rec) { pararMic(); return; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    rec = new SR(); rec.lang = "es-PE"; rec.interimResults = true; rec.continuous = true;
    base = ta.value ? ta.value.replace(/\s*$/, " ") : "";
    rec.onresult = e => { let t = ""; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; ta.value = base + t; };
    const fin = () => { rec = null; micBtn.classList.remove("grab"); micBtn.textContent = "🎤"; ta.focus(); };
    rec.onend = fin;
    rec.onerror = e => { fin(); if (e.error === "not-allowed" || e.error === "service-not-allowed") toast("Permite el micrófono para poder dictar"); else if (e.error === "no-speech") toast("No te escuché. Intenta otra vez"); };
    micBtn.classList.add("grab"); micBtn.textContent = "⏹";
    try { rec.start(); } catch (e) { rec = null; micBtn.classList.remove("grab"); micBtn.textContent = "🎤"; }
  };
  const VOZ = "ovejita.voz"; let autoVoz = false; try { autoVoz = localStorage.getItem(VOZ) === "1"; } catch (e) {}
  const vozBtn = h("button", { class: "btn txt chico", type: "button" });
  const pintarVoz = () => { vozBtn.textContent = autoVoz ? "🔊 Voz: sí" : "🔇 Voz: no"; vozBtn.setAttribute("aria-pressed", autoVoz ? "true" : "false"); };
  vozBtn.onclick = () => {
    autoVoz = !autoVoz; try { localStorage.setItem(VOZ, autoVoz ? "1" : "0"); } catch (e) {}
    if (!autoVoz && window.speechSynthesis) speechSynthesis.cancel();
    pintarVoz(); toast(autoVoz ? "Te leeré mis respuestas en voz alta" : "Voz desactivada");
  };
  pintarVoz();
  const otraBtn = h("button", { class: "btn txt chico", type: "button", "aria-label": "Probar otra voz" }, "🎙 Otra voz");
  otraBtn.onclick = () => {
    const vs = voces(); if (!vs.length) { toast("Este aparato no tiene voces en español"); return; }
    const i = vs.findIndex(v => v === vozElegida()); const v = vs[(i + 1) % vs.length];
    try { localStorage.setItem("ovejita.vozn", v.voiceURI); } catch (e) {}
    const ss = speechSynthesis; ss.cancel();
    const u = new SpeechSynthesisUtterance("Hola Cinthia, así suena esta voz."); u.voice = v; u.lang = v.lang; u.rate = 0.95; ss.speak(u);
    toast("Voz " + ((i + 1) % vs.length + 1) + " de " + vs.length + ": " + v.name.replace(/^(Microsoft|Google)\s*/i, "").slice(0, 28));
  };
  const abajo = () => setTimeout(() => window.scrollTo(0, document.body.scrollHeight), 30);
  const pintarChat = () => {
    const els = S.chat.length ? S.chat.map(burbuja)
      : [h("p", { class: "suave centro chico", style: "text-align:center" }, "Cuéntame lo que quieras. Aquí te escucho.")];
    const ult = S.chat[S.chat.length - 1];
    if (ult && ult.role === "assistant" && Array.isArray(ult.opciones) && ult.opciones.length && !ocupado)
      els.push(h("div", { class: "opciones" }, ult.opciones.map(o => h("button", { class: "chip", onclick: () => { ta.value = o; enviar(); } }, o))));
    lista.replaceChildren(...els);
    abajo();
  };
  const EMO = { "😊": "😊 😄 😂 🥹 🥰 😍 😘 😌 😴 😢 😭 😔 😡 🤗 🙂 😅 🥺 🤔 😎 🙃", "💜": "💜 🤍 💖 💗 💕 🩷 💙 💚 💛 🧡 ❤️ 🩵 ✨ 🌸", "🙏": "🙏 🤝 👍 👏 🙌 💪 🫶 🫂 👋 ✌️ 👀 🎉", "🐑": "🐑 🐶 🐱 🌈 ☀️ 🌙 ⭐ 🌷 🌻 🍀 🌧️ 🦋", "☕": "☕ 🍫 🍰 🍕 🍿 🎬 🎵 🎧 📖 🛌 🧸 🎁" };
  const panel = h("div", { class: "emojis", hidden: true });
  const cuerpo = h("div", { class: "emo-grid" });
  const poner = k => cuerpo.replaceChildren(...EMO[k].split(" ").map(e => h("button", { class: "emo-b", type: "button", onclick: () => { ta.setRangeText(e, ta.selectionStart, ta.selectionEnd, "end"); ta.focus(); } }, e)));
  const tabs = h("div", { class: "emo-tabs" }, Object.keys(EMO).map(k => h("button", { class: "emo-t", type: "button", onclick: () => poner(k) }, k)));
  panel.append(tabs, cuerpo); poner("😊");
  const emBtn = h("button", { class: "btn sec emo-abrir", type: "button", "aria-label": "Emojis", onclick: () => { panel.hidden = !panel.hidden; } }, "😊");
  let ocupado = false;
  async function enviar() {
    pararMic(); const t = ta.value.trim(); if (!t || ocupado) return;
    if (window.speechSynthesis) speechSynthesis.cancel();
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
      if (d.aviso) { console.warn("busqueda:", d.aviso); toast("No pude buscar en internet ahora (" + String(d.aviso).slice(0, 60) + ")"); }
      const gu = extraerRecs(d.text); d.text = gu.texto || d.text;
      if (gu.nc) toast("Guardé " + (gu.nc === 1 ? "1 cita" : gu.nc + " citas") + " en Mis citas 📖");
      else if (gu.n) toast("Guardé " + (gu.n === 1 ? "1 recomendación" : gu.n + " recomendaciones") + " ⭐");
      S.chat.push({ role: "assistant", content: d.text, opciones: Array.isArray(d.opciones) ? d.opciones.slice(0, 4) : [] });
      agregarNotas(d.notas); guardar();
    } catch (e) {
      S.chat.pop(); guardar(); ta.value = t;
      toast(e.message === "codigo" ? "El código no coincide" : "No pude responder ahora. Tu mensaje sigue aquí.");
      if (e.message === "codigo") { pintar(); return; }
    }
    ocupado = false; btn.disabled = false; pintarChat();
    if (autoVoz) { const u = S.chat[S.chat.length - 1]; const bs = lista.querySelectorAll(".oir"); if (u && u.role === "assistant" && bs.length) hablar(u.content, bs[bs.length - 1]); }
  }
  const nueva = () => { if (!S.chat.length) return; S.chat = []; guardar(); pintarChat(); toast("Conversación nueva"); };
  setTimeout(pintarChat, 0);
  return h("section", { class: "pantalla" },
    h("div", { class: "barra" }, volver(), vozBtn, window.speechSynthesis ? otraBtn : "", h("button", { class: "btn txt chico", onclick: nueva }, "Empezar de nuevo")),
    h("div", { class: "centro", style: "display:flex;justify-content:center" }, oveja("escuchando", "m")),
    lista,
    h("div", { class: "compositor-w" }, panel, h("div", { class: "compositor" }, h("div", { class: "herr" }, emBtn, micBtn, btn), ta),
      h("button", { class: "volver-abajo", onclick: () => { if (window.speechSynthesis) speechSynthesis.cancel(); history.back(); } }, "‹ Volver al menú")));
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

/* ---------- Recomendaciones ---------- */
const TIPOS = { peliculas: ["🎬", "Películas", "Ya la vi"], musica: ["🎵", "Música", "Ya la escuché"], libros: ["📚", "Libros", "Ya lo leí"] };
function tipoRec(t) {
  t = norm(t || "");
  if (/peli|cine|serie|film/.test(t)) return "peliculas";
  if (/mus|cancion|disco|artista|album|banda/.test(t)) return "musica";
  if (/libro|lectura/.test(t)) return "libros";
  return "";
}
function agregarRec(tipo, titulo, nota) {
  S.recs = S.recs || []; titulo = String(titulo || "").trim().slice(0, 120); if (!tipo || titulo.length < 2) return false;
  if (S.recs.some(r => r.tipo === tipo && norm(r.titulo) === norm(titulo))) return false;
  S.recs.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), tipo, titulo, nota: String(nota || "").trim().slice(0, 200), hecho: false });
  if (S.recs.length > 300) S.recs = S.recs.slice(0, 300);
  return true;
}
function extraerRecs(texto) {
  let n = 0, nc = 0;
  texto = String(texto || "").replace(/<<cita:\s*([^>]{3,900})>>/gi, (_, x) => {
    const i = x.indexOf("|"); const ref = (i < 0 ? x : x.slice(0, i)).trim().slice(0, 60); const nota = (i < 0 ? "" : x.slice(i + 1)).trim().slice(0, 700);
    if (ref.length > 2 && !S.citas.some(c => norm(c.ref) === norm(ref))) { S.citas.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ref, nota, fav: false, ts: Date.now() }); nc++; }
    return "";
  });
  texto = String(texto || "").replace(/<<sugerido:\s*([^>]{3,300})>>/gi, (_, x) => {
    const p = x.split("|").map(v => v.trim()); const t = String(p[1] || "").slice(0, 100);
    if (t.length > 1) { S.sug = S.sug || []; if (!S.sug.some(y => norm(y.titulo) === norm(t))) S.sug.push({ tipo: p[0] || "", titulo: t, aut: String(p[2] || "").slice(0, 60) }); if (S.sug.length > 30) S.sug = S.sug.slice(-30); }
    return "";
  });
  const limpio = String(texto || "").replace(/<<guardar:\s*([^>]{3,300})>>/gi, (_, x) => {
    const p = x.split("|").map(v => v.trim()); if (agregarRec(tipoRec(p[0]), p[1], p[2])) n++; return "";
  }).replace(/\n{3,}/g, "\n\n").trim();
  return { texto: limpio, n, nc };
}
function recs() {
  const tab = TIPOS[params.tab] ? params.tab : "peliculas";
  const lista = (S.recs || []).filter(r => r.tipo === tab);
  const ti = h("input", { type: "text", placeholder: "Título", "aria-label": "Título", maxlength: 120 });
  const no = h("input", { type: "text", placeholder: "Nota (opcional)", "aria-label": "Nota", maxlength: 200 });
  const add = () => { if (agregarRec(tab, ti.value, no.value)) { guardar(); toast("Guardado ⭐"); pintar(); } else toast("Escribe un título nuevo"); };
  return h("section", { class: "pantalla" },
    h("div", { class: "barra" }, volver()),
    h("div", { class: "centro", style: "display:flex;flex-direction:column;align-items:center" }, oveja("leyendo", "m"), h("h2", {}, "Recomendaciones")),
    h("div", { class: "emo-tabs rec-tabs" }, Object.keys(TIPOS).map(k =>
      h("button", { class: "chip" + (k === tab ? " on" : ""), onclick: () => ir("recs", { tab: k }, true) }, TIPOS[k][0] + " " + TIPOS[k][1]))),
    lista.length ? lista.map(r => h("div", { class: "item rec" + (r.hecho ? " hecho" : "") },
      h("div", { class: "ref" }, r.titulo), r.nota && h("p", { class: "nota" }, r.nota),
      h("div", { class: "acciones" },
        h("button", { class: "mini", onclick: () => { r.hecho = !r.hecho; guardar(); pintar(); } }, r.hecho ? "↩ Pendiente" : "✓ " + TIPOS[tab][2]),
        h("button", { class: "mini peligro", onclick: () => { S.recs = S.recs.filter(x => x.id !== r.id); guardar(); pintar(); } }, "Borrar"))))
      : h("p", { class: "suave centro chico", style: "text-align:center" }, "Aún no hay nada aquí. Pídele a la ovejita que te guarde una recomendación, o agrégala tú."),
    h("div", { class: "tarjeta" }, h("p", { class: "suave chico", style: "margin:0 0 8px" }, "Agregar a " + TIPOS[tab][1].toLowerCase()), ti, no,
      h("div", { class: "fila" }, h("button", { class: "btn", onclick: add }, "Agregar"))));
}

/* ---------- Clave de la app (solo en este aparato) ---------- */
const ACT = "ovejita.act";
let bloqueado = false, tecladoActivo = null, olvidando = false, ultimoOculto = 0, ultimaAct = Date.now();
const marcar = () => { ultimaAct = Date.now(); try { localStorage.setItem(ACT, String(ultimaAct)); } catch (e) {} };
const tienePin = () => !!(S.clave && S.clave.h);
async function hashPin(pin, sal) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sal + ":" + pin));
  return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
}
function bloquear() { if (!tienePin() || bloqueado) return; bloqueado = true; olvidando = false; pintar(); }
function teclado(alCompletar) {
  let v = "";
  const pts = h("div", { class: "pin-puntos" }, [0, 1, 2, 3].map(() => h("span", { class: "pin-punto" })));
  const luz = () => Array.from(pts.children).forEach((p, i) => p.classList.toggle("on", i < v.length));
  const tocar = d => {
    if (v.length >= 4) return; v += d; luz();
    if (v.length === 4) { const x = v; setTimeout(async () => { const ok = await alCompletar(x); if (ok !== true) { v = ""; luz(); } }, 120); }
  };
  const borrar = () => { v = v.slice(0, -1); luz(); };
  const tecla = (t, fn) => h("button", { class: "tecla", onclick: fn, "aria-label": t }, t);
  const api = { tocar, borrar,
    el: h("div", {}, pts, h("div", { class: "teclado" },
      ["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(d => tecla(d, () => tocar(d))),
      h("span"), tecla("0", () => tocar("0")), tecla("⌫", borrar))) };
  tecladoActivo = api; return api;
}
function pantallaBloqueo() {
  if (olvidando) {
    const ic = h("input", { type: "text", placeholder: "Tu código de conexión", autocomplete: "off", autocapitalize: "off", "aria-label": "Código" });
    const ok = async () => {
      const v = ic.value.trim(); if (!v || !WORKER_URL) return;
      try {
        const r = await fetch(WORKER_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: v, action: "get" }) });
        if (r.status === 401) { toast("El código no coincide"); return; }
        if (!r.ok) throw new Error("http");
        S.clave = null; S.cfg.code = v; guardar(); bloqueado = false; olvidando = false; marcar();
        toast("Quité la clave. Puedes poner otra desde el menú 💜"); pintar();
      } catch (e) { toast("No pude verificar. Revisa tu señal."); }
    };
    return h("section", { class: "pantalla centro" }, oveja("durmiendo", "m"), h("h2", {}, "Olvidé mi clave"),
      h("p", { class: "suave chico" }, "Escribe tu código de conexión y quito la clave de este aparato."),
      h("div", { class: "tarjeta" }, ic, h("div", { class: "fila" }, h("button", { class: "btn", onclick: ok }, "Quitar clave"))),
      h("button", { class: "btn txt chico", onclick: () => { olvidando = false; pintar(); } }, "Volver"));
  }
  let fallos = 0;
  const olv = h("button", { class: "btn txt chico", style: "visibility:hidden", onclick: () => { olvidando = true; pintar(); } }, "Olvidé mi clave");
  const t = teclado(async pin => {
    if (await hashPin(pin, S.clave.s) === S.clave.h) { bloqueado = false; marcar(); pintar(); return true; }
    fallos++; toast("Esa no es"); if (fallos >= 3) olv.style.visibility = "visible"; return false;
  });
  return h("section", { class: "pantalla centro" }, oveja("durmiendo", "m"), h("h2", {}, "Tu clave"), t.el, olv);
}
function clave() {
  const paso = params.paso || 1;
  if (tienePin() && !params.cambiar) {
    return h("section", { class: "pantalla centro" },
      h("div", { class: "barra", style: "width:100%" }, volver()),
      oveja("acompanando", "m"), h("h2", {}, "Clave activada"),
      h("p", { class: "suave chico" }, "Se pide después de 1 minuto sin usar la app. Es la misma en todos tus aparatos conectados."),
      h("div", { class: "fila" },
        h("button", { class: "btn", onclick: () => ir("clave", { cambiar: true }, true) }, "Cambiar clave"),
        h("button", { class: "btn sec", onclick: () => { S.clave = null; guardar(); toast("Clave quitada"); ir("clave", {}, true); } }, "Quitar clave")));
  }
  const t = teclado(async pin => {
    if (paso === 1) { ir("clave", { paso: 2, nuevo: pin, cambiar: params.cambiar }, true); return true; }
    if (pin !== params.nuevo) { toast("No coinciden. Intenta otra vez."); ir("clave", { paso: 1, cambiar: params.cambiar }, true); return true; }
    const sal = Math.random().toString(36).slice(2) + Date.now().toString(36);
    S.clave = { s: sal, h: await hashPin(pin, sal) }; guardar(); marcar();
    toast("Clave lista 🔒"); ir("menu", {}, true); return true;
  });
  return h("section", { class: "pantalla centro" },
    h("div", { class: "barra", style: "width:100%" }, volver()),
    oveja("acompanando", "m"), h("h2", {}, paso === 1 ? "Elige 4 números" : "Escríbela otra vez"),
    h("p", { class: "suave chico" }, "Con ella la app se cierra sola si no la usas."), t.el);
}
document.addEventListener("keydown", e => {
  if (!tecladoActivo || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[0-9]$/.test(e.key)) tecladoActivo.tocar(e.key); else if (e.key === "Backspace") tecladoActivo.borrar();
});
["pointerdown", "keydown", "scroll", "touchstart"].forEach(ev => document.addEventListener(ev, () => { if (!bloqueado && Date.now() - ultimaAct > 4000) marcar(); }, { passive: true, capture: true }));
const revisarLock = () => {
  if (!tienePin() || bloqueado) return;
  const a = Math.max(ultimaAct, Number(localStorage.getItem(ACT) || 0));
  if (Date.now() - a > 60000) bloquear();
};
setInterval(revisarLock, 5000);
window.addEventListener("pageshow", revisarLock);
window.addEventListener("focus", revisarLock);
if (S.cfg && !S.cfg.mig16 && (S.survey.done || (S.chat || []).length)) { S.cfg.mig16 = 1; agregarRec("libros", "The Highly Sensitive Person (Personas altamente sensibles)", "Elaine Aron"); guardar(); }
if (S.cfg && !S.cfg.mig17 && (S.survey.done || (S.chat || []).length)) {
  S.cfg.mig17 = 1;
  [["Santiago 1:5-6", "Si alguno de ustedes ve que le falta sabiduría, que se la pida a Dios, pues da con agrado a todos sin hacerse rogar. Él se la dará.\n\n6. Pero hay que pedir con fe, sin vacilar, porque el que vacila se parece a las olas del mar que están a merced del viento."],
   ["Santiago 1:19-20", "19. Hermanos muy queridos, sean prontos para escuchar, pero lentos para hablar y enojarse,\n\n20. pues la ira del hombre no realiza la justicia de Dios."],
   ["Proverbios 15:1", "Una respuesta amable calma la furia, una palabra hiriente hace que aumente la cólera."]]
    .forEach(([ref, nota]) => { if (!S.citas.some(c => norm(c.ref) === norm(ref))) S.citas.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ref, nota, fav: false, ts: Date.now() }); });
  guardar();
}
if (S.cfg && S.cfg.pin && !S.clave) { S.clave = S.cfg.pin; delete S.cfg.pin; guardar(); }
{ const a = Number(localStorage.getItem(ACT) || 0); if (tienePin() && (!a || Date.now() - a > 60000)) bloqueado = true; }

/* ---------- Inicio ---------- */
const VERSION = "V1";
let recargado = false;
const hubo = "serviceWorker" in navigator && !!navigator.serviceWorker.controller;
function buscarActualizacion() { if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); }
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  if (hubo) navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (recargado) return; recargado = true;
    const ae = document.activeElement;
    if (ae && (ae.tagName === "TEXTAREA" || ae.tagName === "INPUT") && ae.value) return;
    location.reload();
  });
}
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
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { ultimoOculto = Date.now(); marcar(); return; }
  if (tienePin() && ultimoOculto && Date.now() - ultimoOculto > 60000) bloquear();
  revisarLock();
  buscarActualizacion();
  alAbrir();
});
