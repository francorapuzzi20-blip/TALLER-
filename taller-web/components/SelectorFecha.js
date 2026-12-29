"use client";
import { COLORS, HEAD, hoyLocal, fmtFecha } from "../lib/theme";

const ayer = (hoy) => {
  const [y, m, d] = hoy.split("-").map(Number);
  const dt = new Date(y, m - 1, d - 1);
  const p = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
};

// Botones para elegir el día: Hoy, Ayer u Otra fecha. Si valor está vacío, no hay ninguno marcado.
// fechaTrabajo: suma un botón con el día del trabajo. claro: colores para el papel del presupuesto.
export default function SelectorFecha({ valor, onChange, fechaTrabajo, claro }) {
  const hoy = hoyLocal();
  const conTrabajo = fechaTrabajo && fechaTrabajo !== hoy && fechaTrabajo !== ayer(hoy);
  const otra = !!valor && valor !== hoy && valor !== ayer(hoy) && !(conTrabajo && valor === fechaTrabajo);
  const chip = (activo) =>
    claro
      ? { fontSize: 13, padding: "7px 11px", borderRadius: 6, cursor: "pointer", border: `1px solid ${activo ? COLORS.accent : "#D8D3C4"}`, background: activo ? COLORS.accent : "#F4F1EA", color: activo ? "#1A1204" : "#2C2C2A" }
      : { fontSize: 13, padding: "6px 12px", borderRadius: 6, cursor: "pointer", border: `1px solid ${activo ? COLORS.accent : COLORS.border}`, background: activo ? `${COLORS.accent}22` : "transparent", color: activo ? COLORS.accent : COLORS.textMuted, ...HEAD };
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      <button type="button" onClick={() => onChange(hoy)} style={chip(valor === hoy)}>
        Hoy
      </button>
      <button type="button" onClick={() => onChange(ayer(hoy))} style={chip(valor === ayer(hoy))}>
        Ayer
      </button>
      {conTrabajo && (
        <button type="button" onClick={() => onChange(fechaTrabajo)} style={chip(valor === fechaTrabajo)}>
          Día del trabajo ({fmtFecha(fechaTrabajo)})
        </button>
      )}
      <label style={{ ...chip(otra), position: "relative", display: "inline-flex", alignItems: "center" }}>
        {otra ? fmtFecha(valor) : "Otra fecha"}
        <input
          type="date"
          aria-label="Otra fecha"
          value={valor}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => e.currentTarget.showPicker && e.currentTarget.showPicker()}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }}
        />
      </label>
    </div>
  );
}
