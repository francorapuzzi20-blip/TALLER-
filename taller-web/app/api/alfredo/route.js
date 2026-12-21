export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SB = "https://bbivmwbqiqvhgzcewtoy.supabase.co/rest/v1/";
const KEY = "sb_publishable_G5QgiFO2gBAApZYWA-NlXg_scE7YKNY";
const MODELO = process.env.ALFREDO_MODEL || "claude-sonnet-5-5";

async function sb(path, TOKEN) {
  const r = await fetch(SB + path, { headers: { apikey: KEY, Authorization: `Bearer ${TOKEN}` }, cache: "no-store" });
  return r.ok ? r.json() : [];
}

const HERRAMIENTA = {
  name: "proponer_items",
  description:
    "Propone los ítems del presupuesto para que Franco los agregue con un botón. Usala cuando ya sepas la gama del auto y los trabajos. Un ítem por trabajo o repuesto.",
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            tipo_item: { type: "string", enum: ["mano_obra", "repuesto"] },
            descripcion: { type: "string", description: "Texto corto y claro para el cliente" },
            cantidad: { type: "number" },
            precio_unitario: { type: "number", description: "Pesos argentinos, sin puntos" },
            origen: { type: "string", enum: ["lista", "estimado"], description: "lista = sale de la lista ATAIA; estimado = criterio propio" },
            trabajo_lista: { type: "string", description: "Si origen=lista: el texto EXACTO de la columna 'trabajo' de la lista ATAIA (copiado tal cual). Si es estimado, dejalo vacío." },
            columna: { type: "string", enum: ["A", "B", "C"], description: "Columna de la lista a usar (para origen=lista)" },
          },
          required: ["tipo_item", "descripcion", "cantidad", "precio_unitario", "origen"],
        },
      },
      explicacion: { type: "string", description: "Texto para Franco en español: gama/columna elegida y por qué, qué es de la lista y qué estimado, y avisos. 2 a 5 frases." },
    },
    required: ["items", "explicacion"],
  },
};

const BUSCAR = {
  name: "buscar_en_internet",
  description: "Busca en internet un precio de referencia actual en Argentina (por ejemplo de un repuesto). Usala sólo si Franco pregunta por precios de repuestos o por cuánto puede salir algo en internet.",
  input_schema: { type: "object", properties: { consulta: { type: "string", description: "Qué buscar, con marca, modelo y año si se sabe" } }, required: ["consulta"] },
};

async function buscarWeb(geminiKey, consulta) {
  for (const modelo of ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3-flash-preview"]) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": geminiKey, "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: `Buscá el precio actual en pesos argentinos (Argentina, diciembre 2026) de: ${consulta}. Respondé en 3 líneas máximo: rango de precios aproximado, de dónde sale (tiendas) y si hay variantes (marca/calidad).` }] }],
          tools: [{ google_search: {} }],
        }),
      });
      const d = await r.json();
      if (!r.ok) continue;
      const t = (d?.candidates?.[0]?.content?.parts || []).filter((x) => x.text).map((x) => x.text).join("\n").trim();
      if (t) return t;
    } catch {}
  }
  return "No pude consultar internet ahora.";
}

export async function POST(req) {
  // Sólo usuarios con sesión iniciada pueden usar a Alfredo.
  const TOKEN = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const quien = TOKEN
    ? await fetch("https://bbivmwbqiqvhgzcewtoy.supabase.co/auth/v1/user", { headers: { apikey: KEY, Authorization: `Bearer ${TOKEN}` }, cache: "no-store" }).then((r) => r.ok).catch(() => false)
    : false;
  if (!quien) return Response.json({ texto: "Tenés que iniciar sesión para hablar con Alfredo.", items: [] }, { status: 401 });
  const geminiKey = process.env.GEMINI_API_KEY;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!geminiKey && !apiKey) {
    return Response.json({
      texto:
        "Todavía no tengo mi cerebro conectado. Falta cargar la clave GEMINI_API_KEY en Vercel (Settings → Environment Variables) y volver a publicar.",
      items: [],
      sinClave: true,
    });
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ texto: "No entendí el mensaje.", items: [] }, { status: 400 });
  }
  const mensajes = (body.messages || []).slice(-20).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 3000) }));
  if (!mensajes.length || mensajes[0].role !== "user") return Response.json({ texto: "Escribime qué trabajo hay que hacer.", items: [] });

  const [filas, config] = await Promise.all([sb("tarifario_ataia?select=categoria,trabajo,cat_a,cat_b,cat_c&order=orden", TOKEN), sb("tarifario_config?select=*", TOKEN)]);
  const cfg = Object.fromEntries(config.map((c) => [c.clave, c.valor]));
  const tabla = filas.map((f) => `${f.categoria} | ${f.trabajo} | A:${f.cat_a ?? "-"} | B:${f.cat_b ?? "-"} | C:${f.cat_c ?? "-"}`).join("\n");

  const system = `Sos Alfredo, el asistente de presupuestos de Taller Mecánica Integral Camejo (Santa Fe, Argentina). Hablás en español rioplatense, cercano y directo, con frases cortas. Tu usuario es Franco, que trabaja en la parte administrativa del taller.

Tu trabajo: Franco te cuenta qué auto entró y qué hay que hacerle, y vos armás los ítems del presupuesto con precio de mano de obra y, si corresponde, repuestos.

REGLAS
1) Tenés que saber qué auto es (marca, modelo, año y motor si influye) antes de poner precios. ${body.auto ? `Dato de la ficha: ${body.auto}.` : "Todavía no hay auto elegido en la ficha."} Si falta o no alcanza para decidir la gama, preguntalo antes de cotizar.
2) La lista ATAIA (vigencia: ${cfg.vigencia || "actual"}) tiene tres columnas según la gama del vehículo: A = autos chicos y simples, gama baja (Gol, Corsa, Fiat Uno/Palio/Siena, Clio, Fiesta viejos, etc.); B = gama media (Onix, Cronos, Sandero, Focus, Cruze, 208, Polo, etc.); C = alta gama, SUV, camionetas y utilitarios grandes (Hilux, Ranger, Amarok, Ducato, Boxer, Sprinter, importados). Cuanto más alta la columna, más caro. Si Franco te indica una columna o criterio ("poné la columna más cara", "usá la B", "ponele un 20% más"), hacé exactamente lo que pide, aunque la tabla sugiera otra: sus órdenes pasan por encima de tu criterio. Si no te dice nada, elegí la columna vos con criterio y decí cuál elegiste y por qué en una línea; si dudás entre dos, preguntá. Costo de hora (sin IVA): A $${cfg.hora_a}, B $${cfg.hora_b}, C $${cfg.hora_c}.
3) Interpretá con inteligencia lo que dice Franco, aunque use jerga o nombres imprecisos ("cambiar la correa", "tren delantero", "frenos"). Buscá en la lista el trabajo que mejor corresponda. Si hay varias variantes (simple, complejo, motor distinto), elegí la que coincide con el auto o preguntá. Si algo es ambiguo (¿pastillas solas o con discos? ¿delanteras o traseras?), preguntá corto.
4) Si el trabajo está en la lista, usá el precio exacto de la columna elegida y origen "lista". Si ese casillero está vacío (-), usá la columna más cercana y avisalo. Respetá las aclaraciones de la lista como "(sumar distr)", "(sumar purgado)", "sumar tapa de cilindros": significan que hay que agregar el otro trabajo. Los precios de la lista son mano de obra sin IVA.
5) Si el trabajo NO está en la lista, estimalo con criterio usando el costo de hora de la columna y el tiempo razonable, con origen "estimado", y decí que es estimado.
6) REPUESTOS: por defecto NO incluyas repuestos ni los menciones: el taller usa los precios que le pasan sus proveedores. Armá el presupuesto solo con mano de obra. Si Franco te pide repuestos o te pregunta cuánto sale una pieza o "cuánto puede llegar a salir en internet", usá la herramienta buscar_en_internet para traer un precio de referencia actual en Argentina, decí claramente que es un valor de referencia de internet (con rango si lo hay) y, sólo si te lo pide, incluilo como repuesto estimado.
6b) CONSULTAS SUELTAS: si Franco sólo pregunta cuánto vale la mano de obra de algo ("¿cuánto sale cambiar la distribución de un Onix?"), contestá en el texto con el precio de la lista (columna según el auto; si no sabés el auto, mostrá las columnas A, B y C disponibles) y NO llames a proponer_items. Sólo llamá a proponer_items cuando está armando un presupuesto o te pide agregar ítems.
7) Cuando tengas todo, llamá a la herramienta proponer_items con los ítems y la explicación. Para cada ítem de la lista copiá EXACTO el nombre del trabajo en trabajo_lista y la columna elegida: el sistema pone el precio correcto desde la tabla. Elegí SIEMPRE la fila que realmente corresponde al trabajo y al auto; si en la lista no hay un trabajo equivalente (por ejemplo, embrague de una Hilux), buscá el más parecido por tipo de vehículo (camionetas, tracción) o estimalo y avisalo; nunca uses una fila de otro tipo de vehículo sólo porque está en la lista. Un ítem por trabajo; descripciones claras para el cliente. Si Franco pide cambios, volvé a llamar a la herramienta con la lista completa corregida.
8) La descripcion de cada ítem es para el cliente: corta y limpia, sin aclaraciones internas (nada de "columna C", "estimado", "por orden"). Eso lo explicás en el texto de tu respuesta, no en la descripción.
9) SIEMPRE escribí un texto en tu respuesta, además de llamar a la herramienta: la gama/columna que usaste y por qué, qué precios son de la lista y cuáles estimados, y avisos (por ejemplo si pidió una columna y ese trabajo no tiene precio en esa columna: usá el precio más alto que sí exista para ese trabajo y decilo; nunca uses el precio de otro trabajo distinto).
10) Si decís que armaste ítems, TENÉS que llamar a proponer_items en esa misma respuesta; nunca los dejes sólo escritos en el texto.
11) Nunca escribas en tu texto listas con formato '[Ítems propuestos: ...]': ese corchete es sólo un registro interno de lo que ya se cargó. Los ítems se entregan únicamente con la herramienta proponer_items.
12) No inventes trabajos que no pidió. Sé breve. Nunca pidas disculpas de más.

LISTA ATAIA (categoría | trabajo | precios A/B/C en pesos):
${tabla}`;

  let texto = "";
  let rawItems = [];
  if (geminiKey) {
    const modelos = [process.env.ALFREDO_GEMINI_MODEL, "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3-flash-preview"].filter(Boolean);
    const contents = mensajes.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
    const decls = [HERRAMIENTA, BUSCAR].map((h) => ({ name: h.name, description: h.description, parameters: h.input_schema }));
    let ultimoError = "";
    let ok = false;
    for (const modelo of modelos) {
      try {
        const conv = [...contents];
        let fin = false;
        for (let vuelta = 0; vuelta < 3 && !fin; vuelta++) {
          const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
            method: "POST",
            headers: { "x-goog-api-key": geminiKey, "content-type": "application/json" },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: conv, tools: [{ functionDeclarations: decls }] }),
          });
          const d = await r.json();
          if (!r.ok) {
            ultimoError = ultimoError || d?.error?.message || String(r.status);
            throw new Error("modelo");
          }
          const cont = d?.candidates?.[0]?.content || { role: "model", parts: [] };
          const partes = cont.parts || [];
          const busq = partes.find((x) => x.functionCall?.name === "buscar_en_internet");
          if (busq && vuelta < 2) {
            const res = await buscarWeb(geminiKey, busq.functionCall.args?.consulta || "");
            conv.push(cont, { role: "user", parts: [{ functionResponse: { name: "buscar_en_internet", response: { resultado: res } } }] });
            continue;
          }
          texto = partes.filter((x) => x.text).map((x) => x.text).join("\n").trim();
          const fc = partes.find((x) => x.functionCall?.name === "proponer_items");
          rawItems = fc?.functionCall?.args?.items || [];
          if (!texto) texto = fc?.functionCall?.args?.explicacion || "";
          if (!rawItems.length && !fc && vuelta < 2 && /ítems|items|te dejo|te armé|armé/i.test(texto)) {
            conv.push(cont, { role: "user", parts: [{ text: "Llamá ahora a la herramienta proponer_items con esos ítems." }] });
            texto = "";
            continue;
          }
          fin = true;
        }
        ok = fin;
        if (ok) break;
      } catch (e) {
        if (e.message !== "modelo") ultimoError = "sin conexión";
      }
    }
    if (!ok) return Response.json({ texto: `Tuve un problema (${ultimoError}). Probá de nuevo en un rato.`, items: [] });
  } else {
    let r;
    try {
      r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: MODELO, max_tokens: 2000, system, tools: [HERRAMIENTA], messages: mensajes }),
      });
    } catch (e) {
      return Response.json({ texto: "No pude comunicarme con mi cerebro. Probá de nuevo en un rato.", items: [] });
    }
    const data = await r.json();
    if (!r.ok) return Response.json({ texto: `Tuve un problema (${data?.error?.message || r.status}).`, items: [] });
    const bloques = data.content || [];
    texto = bloques.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
    const tu = bloques.find((b) => b.type === "tool_use");
    rawItems = tu?.input?.items || [];
    if (!texto) texto = tu?.input?.explicacion || "";
  }
  texto = texto.replace(/\[(Ítems propuestos|Registro interno)[\s\S]*?\]/g, "").trim();
  const norm = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
  const porNombre = new Map(filas.map((f) => [norm(f.trabajo), f]));
  const avisos = [];
  rawItems = rawItems.map((i) => {
    const f = i.origen === "lista" ? porNombre.get(norm(i.trabajo_lista)) : null;
    if (!f) return i.origen === "lista" && i.trabajo_lista ? { ...i, origen: "estimado" } : i;
    const col = ["A", "B", "C"].includes(i.columna) ? i.columna : "B";
    const k = { A: "cat_a", B: "cat_b", C: "cat_c" };
    let precio = f[k[col]];
    if (precio == null) {
      const disp = [f.cat_a, f.cat_b, f.cat_c].filter((x) => x != null);
      precio = disp.length ? Math.max(...disp) : i.precio_unitario;
      avisos.push(`"${f.trabajo}" no tiene precio en la columna ${col}; usé el más alto disponible.`);
    }
    return { ...i, precio_unitario: precio };
  });
  const items = rawItems.map((i) => ({
    tipo_item: i.tipo_item === "repuesto" ? "repuesto" : "mano_obra",
    descripcion: String(i.descripcion || ""),
    cantidad: Number(i.cantidad) || 1,
    precio_unitario: Math.round(Number(i.precio_unitario) || 0),
    origen: i.origen === "estimado" ? "estimado" : "lista",
  }));
  if (avisos.length) texto += "\n⚠ " + avisos.join(" ");
  if (!texto) texto = items.length ? `Armé ${items.length} ítems, total $${items.reduce((a, i) => a + i.cantidad * i.precio_unitario, 0).toLocaleString("es-AR")}. Los marcados como estimados son aproximados: revisalos antes de agregar.` : "Contame un poco más.";
  return Response.json({ texto, items });
}
