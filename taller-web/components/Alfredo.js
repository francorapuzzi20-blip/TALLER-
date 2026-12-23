"use client";
import { useEffect, useRef, useState } from "react";
import { Bot, X, Send, Plus } from "lucide-react";
import { COLORS, HEAD, MONO, fmt } from "../lib/theme";
import { supabase } from "../lib/supabaseClient";

// Burbuja de chat con Alfredo, el asistente de presupuestos.
// onAgregar(items): agrega los ítems propuestos al presupuesto en curso.
// Saca el formato Markdown (asteriscos, numerales) para que no se vean símbolos sueltos.
const limpiarTexto = (t) =>
  String(t || "")
    .replace(/\*\*(.+?)\*\*/gs, "$1")
    .replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|[.,;:!?]|$)/g, "$1$2")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[*-]\s+/gm, "• ")
    .replace(/`/g, "");

export default function Alfredo({ autoTexto, onAgregar }) {
  const [abierto, setAbierto] = useState(false);
  const [msgs, setMsgs] = useState([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fin = useRef(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, pensando, abierto]);

  const enviar = async () => {
    const t = texto.trim();
    if (!t || pensando) return;
    const nuevos = [...msgs, { role: "user", content: t }];
    setMsgs(nuevos);
    setTexto("");
    setPensando(true);
    try {
      const { data: ses } = await supabase.auth.getSession();
      const r = await fetch("/api/alfredo", {
        signal: AbortSignal.timeout(55000),
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ses.session?.access_token || ""}` },
        body: JSON.stringify({
          auto: autoTexto || "",
          messages: nuevos.map((m) => ({
            role: m.role,
            content: m.items?.length
              ? `${m.content}\n[Registro interno, no lo repitas: ítems ya propuestos: ${m.items.map((i) => `${i.descripcion} x${i.cantidad} $${i.precio_unitario}`).join("; ")}]`
              : m.content,
          })),
        }),
      });
      const d = await r.json();
      setMsgs([...nuevos, { role: "assistant", content: d.texto || "…", items: d.items || [], agregado: false }]);
    } catch {
      setMsgs([...nuevos, { role: "assistant", content: "Se cortó la conexión. Probá de nuevo." }]);
    }
    setPensando(false);
  };

  const agregar = (idx) => {
    const m = msgs[idx];
    onAgregar(m.items);
    setMsgs(msgs.map((x, i) => (i === idx ? { ...x, agregado: true } : x)));
  };

  return (
    <>
      {!abierto && (
        <button
          onClick={() => setAbierto(true)}
          aria-label="Hablar con Alfredo"
          style={{ position: "fixed", right: 16, bottom: 16, zIndex: 60, display: "flex", alignItems: "center", gap: 8, padding: "12px 16px", borderRadius: 999, border: "none", background: COLORS.accent, color: "#1A1204", boxShadow: "0 4px 16px rgba(0,0,0,.4)", cursor: "pointer", ...HEAD, fontSize: 14 }}
        >
          <Bot size={20} /> Alfredo
        </button>
      )}
      {abierto && (
        <div
          style={{ position: "fixed", right: 12, bottom: 12, left: 12, maxWidth: 420, marginLeft: "auto", height: "min(560px, 80vh)", zIndex: 60, display: "flex", flexDirection: "column", background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 14, boxShadow: "0 8px 32px rgba(0,0,0,.5)", overflow: "hidden" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", background: COLORS.panelAlt, borderBottom: `1px solid ${COLORS.border}` }}>
            <span style={{ width: 30, height: 30, borderRadius: 999, background: COLORS.accent, color: "#1A1204", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Bot size={18} />
            </span>
            <div style={{ flex: 1 }}>
              <div style={{ color: COLORS.text, fontSize: 15, ...HEAD }}>Alfredo</div>
              <div style={{ color: COLORS.textMuted, fontSize: 11 }}>Te armo el presupuesto con la lista ATAIA</div>
            </div>
            <button onClick={() => setAbierto(false)} aria-label="Cerrar" style={{ background: "transparent", border: "none", color: COLORS.textMuted, cursor: "pointer" }}>
              <X size={18} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            {msgs.length === 0 && (
              <div style={{ color: COLORS.textMuted, fontSize: 13, lineHeight: 1.5 }}>
                ¡Hola Franco! Contame qué auto entró y qué hay que hacerle, y te armo el presupuesto.
                <br />
                Ej: “Vino un Onix 2018, hay que cambiar la distribución y las pastillas de adelante”.
                {autoTexto ? <div style={{ marginTop: 6 }}>Auto elegido: <b style={{ color: COLORS.text }}>{autoTexto}</b></div> : null}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "88%" }}>
                <div style={{ padding: "8px 11px", borderRadius: 12, fontSize: 14, lineHeight: 1.45, whiteSpace: "pre-wrap", background: m.role === "user" ? COLORS.accentDim : COLORS.panelAlt, color: COLORS.text, border: `1px solid ${COLORS.border}` }}>
                  {m.role === "assistant" ? limpiarTexto(m.content) : m.content}
                </div>
                {m.items?.length > 0 && (
                  <div style={{ marginTop: 6, background: COLORS.bg, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 8 }}>
                    {m.items.map((it, j) => (
                      <div key={j} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, padding: "3px 0", color: COLORS.text }}>
                        <span>
                          {it.descripcion}
                          {it.cantidad !== 1 ? ` x${it.cantidad}` : ""}
                          <span style={{ color: it.origen === "estimado" ? COLORS.accent : COLORS.textMuted }}>
                            {" "}· {it.tipo_item === "repuesto" ? "repuesto" : "mano de obra"}
                            {it.origen === "estimado" ? " · estimado" : ""}
                          </span>
                        </span>
                        <span style={{ ...MONO, whiteSpace: "nowrap" }}>{fmt(it.cantidad * it.precio_unitario)}</span>
                      </div>
                    ))}
                    <div style={{ display: "flex", justifyContent: "space-between", borderTop: `1px solid ${COLORS.border}`, marginTop: 4, paddingTop: 4, fontSize: 13, color: COLORS.text }}>
                      <span>Total</span>
                      <span style={MONO}>{fmt(m.items.reduce((a, it) => a + it.cantidad * it.precio_unitario, 0))}</span>
                    </div>
                    <button
                      onClick={() => agregar(i)}
                      disabled={m.agregado}
                      style={{ marginTop: 8, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px 10px", borderRadius: 8, border: "none", background: m.agregado ? COLORS.incomeDim : COLORS.accent, color: m.agregado ? COLORS.income : "#1A1204", fontSize: 13, cursor: m.agregado ? "default" : "pointer", ...HEAD }}
                    >
                      {m.agregado ? "Agregado al presupuesto ✓" : (<><Plus size={14} /> Agregar al presupuesto</>)}
                    </button>
                  </div>
                )}
              </div>
            ))}
            {pensando && <div style={{ color: COLORS.textMuted, fontSize: 13 }}>Alfredo está pensando…</div>}
            <div ref={fin} />
          </div>

          <div style={{ display: "flex", gap: 8, padding: 10, borderTop: `1px solid ${COLORS.border}`, background: COLORS.panelAlt }}>
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && enviar()}
              placeholder="Escribile a Alfredo…"
              style={{ flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: COLORS.bg, color: COLORS.text, fontSize: 14 }}
            />
            <button onClick={enviar} disabled={pensando} aria-label="Enviar" style={{ border: "none", borderRadius: 8, background: COLORS.accent, color: "#1A1204", padding: "0 12px", cursor: "pointer" }}>
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
