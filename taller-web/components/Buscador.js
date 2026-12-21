"use client";
import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { COLORS } from "../lib/theme";

const normal = (t) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/**
 * Campo para elegir escribiendo. Las opciones aparecen recién cuando escribís algo,
 * así no se abre una lista enorme.
 * options: [{ value, label, sub?, buscar? }]
 * fijas: opciones que siempre aparecen arriba (ej: "+ Cliente nuevo")
 */
export default function Buscador({ options, value, onChange, placeholder = "Escribí para buscar...", fijas = [], max = 8, style }) {
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);

  useEffect(() => {
    const cerrar = (e) => {
      if (caja.current && !caja.current.contains(e.target)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("touchstart", cerrar);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("touchstart", cerrar);
    };
  }, []);

  const elegida = [...fijas, ...options].find((o) => o.value === value);

  const q = normal(texto.trim());
  const qs = q.replace(/\s/g, "");
  const resultados = q
    ? options
        .filter((o) => {
          const t = normal(`${o.label} ${o.sub || ""} ${o.buscar || ""}`);
          return t.includes(q) || t.replace(/\s/g, "").includes(qs);
        })
        .slice(0, max)
    : [];

  const elegir = (v) => {
    onChange(v);
    setTexto("");
    setAbierto(false);
  };

  const base = {
    background: COLORS.panelAlt,
    border: `1px solid ${COLORS.border}`,
    color: COLORS.text,
    borderRadius: 6,
    padding: "8px 10px",
    fontSize: 14,
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  };

  if (elegida) {
    return (
      <div style={{ ...base, display: "flex", alignItems: "center", gap: 8, borderColor: COLORS.accent, ...style }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{elegida.label}</div>
          {elegida.sub && <div style={{ fontSize: 11, color: COLORS.textMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{elegida.sub}</div>}
        </div>
        <button type="button" onClick={() => onChange("")} title="Cambiar" style={{ background: "transparent", border: "none", color: COLORS.textMuted, cursor: "pointer", padding: 2, display: "flex" }}>
          <X size={15} />
        </button>
      </div>
    );
  }

  return (
    <div ref={caja} style={{ position: "relative", ...style }}>
      <Search size={14} color={COLORS.textMuted} style={{ position: "absolute", left: 10, top: 12, pointerEvents: "none" }} />
      <input
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && resultados.length > 0) {
            e.preventDefault();
            elegir(resultados[0].value);
          }
          if (e.key === "Escape") setAbierto(false);
        }}
        placeholder={placeholder}
        style={{ ...base, paddingLeft: 30 }}
      />
      {abierto && (fijas.length > 0 || q) && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 30,
            background: COLORS.panel,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 8,
            boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
            overflow: "hidden",
          }}
        >
          {fijas.map((o) => (
            <button key={o.value} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(o.value)} style={itemStyle(COLORS.accent)}>
              {o.label}
            </button>
          ))}
          {q &&
            resultados.map((o) => (
              <button key={o.value} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(o.value)} style={itemStyle(COLORS.text)}>
                <div>{o.label}</div>
                {o.sub && <div style={{ fontSize: 11, color: COLORS.textMuted }}>{o.sub}</div>}
              </button>
            ))}
          {q && resultados.length === 0 && <div style={{ padding: "10px 12px", fontSize: 13, color: COLORS.textMuted }}>No se encontró nada con "{texto}"</div>}
          {!q && fijas.length > 0 && <div style={{ padding: "8px 12px", fontSize: 11, color: COLORS.textMuted }}>Escribí un nombre, patente o modelo para buscar</div>}
        </div>
      )}
    </div>
  );
}

const itemStyle = (color) => ({
  display: "block",
  width: "100%",
  textAlign: "left",
  padding: "9px 12px",
  fontSize: 14,
  color,
  background: "transparent",
  border: "none",
  borderBottom: `1px solid ${COLORS.border}`,
  cursor: "pointer",
});

// Opciones "cliente o auto": se puede buscar por nombre, teléfono, patente o modelo.
export function opcionesClienteAuto(clientes, autos, nombreAuto) {
  const nombreDe = Object.fromEntries(clientes.map((c) => [c.id, c]));
  const deAutos = autos
    .filter((a) => nombreDe[a.cliente_id])
    .map((a) => ({
      value: `auto:${a.id}`,
      label: `${nombreDe[a.cliente_id].nombre} · ${a.placa}`,
      sub: nombreAuto(a),
      buscar: `${nombreDe[a.cliente_id].telefono || ""} ${a.chasis || ""}`,
    }));
  const deClientes = clientes.map((c) => ({ value: `cli:${c.id}`, label: c.nombre, sub: "Cliente (sin elegir auto)", buscar: c.telefono || "" }));
  return [...deAutos, ...deClientes];
}

// Opciones de presupuestos para atarles un gasto.
export function opcionesPresupuestos(docs, fmtFecha) {
  return docs.map((d) => ({
    value: d.id,
    label: `${d.cliente_nombre}${d.auto_label ? " · " + d.auto_label : ""}`,
    sub: `Presupuesto del ${fmtFecha(d.fecha)}`,
    buscar: (d.documento_items || []).map((i) => i.descripcion).join(" "),
  }));
}
