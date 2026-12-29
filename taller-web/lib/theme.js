export const COLORS = {
  bg: "#12161A",
  panel: "#1B2126",
  panelAlt: "#202830",
  border: "#2C363D",
  text: "#E9EDEF",
  textMuted: "#8B98A1",
  accent: "#F5871F",
  accentDim: "#3A2A18",
  steel: "#6C93AA",
  income: "#5FA777",
  incomeDim: "#1E2A22",
  expense: "#C4574A",
  expenseDim: "#2C1E1C",
};

export const HEAD = { fontFamily: "'Space Grotesk', sans-serif" };
export const MONO = { fontFamily: "'IBM Plex Mono', monospace" };

export const fmt = (n) => (Number(n) < 0 ? "−$" : "$") + Math.abs(Number(n || 0)).toLocaleString("es-AR");

// Fecha de hoy en la hora local (Argentina), formato AAAA-MM-DD.
// No usar toISOString(): eso da la fecha en UTC y después de las 21 h marca el día siguiente.
export const hoyLocal = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

// Estados posibles de un auto, con sus colores.
export const ESTADOS_AUTO = [
  { value: "En taller", color: "#F5871F", bg: "#3A2A18" },
  { value: "En espera", color: "#6C93AA", bg: "#20262B" },
  { value: "Entregado", color: "#8B98A1", bg: "transparent" },
];
export const estadoAuto = (v) => ESTADOS_AUTO.find((e) => e.value === v) || ESTADOS_AUTO[2];

// Nombre del auto para mostrar ("Chevrolet Onix"). Antes había marca y modelo separados; ahora se usa un solo campo.
export const modeloAuto = (a) => `${a?.marca || ""} ${a?.modelo || ""}`.trim();
// Igual, pero con motor y válvulas ("Chevrolet Onix 1.4 8V"). Si el modelo ya los tiene escritos, no los repite.
export const nombreAuto = (a) => {
  const base = modeloAuto(a);
  const palabras = base.toUpperCase().replace(/,/g, ".").split(/\s+/);
  const extra = [a?.motor, a?.valvulas].filter((x) => x && !String(x).toUpperCase().split(/\s+/).every((p) => palabras.includes(p)));
  return [base || "Auto", ...extra].join(" ");
};

// Categorías de ingresos y egresos.
export const CATEGORIAS = {
  ingreso: ["Cobros", "Otros ingresos"],
  egreso: ["Repuestos", "Sueldos", "Alquiler", "Luz y servicios", "Herramientas", "Impuestos", "Otros gastos"],
};
export const FORMAS_PAGO = ["Efectivo", "Transferencia", "Tarjeta"];

// Lee un monto escrito a mano: "85.000", "85000", "1.250,50" → número.
export const parseMonto = (v) => {
  const s = String(v ?? "").trim().replace(/\s|\$/g, "");
  if (!s) return NaN;
  if (!/^[\d.,]+$/.test(s)) return NaN;
  const limpio = s.replace(/\./g, "").replace(",", ".");
  const n = Number(limpio);
  return Number.isFinite(n) && n < 1e12 ? n : NaN;
};

// "2026-12-20" → "20/12/2026" (o "20/12" si corto = true).
export const fmtFecha = (f, corto = false) => {
  if (!f) return "";
  const [y, m, d] = String(f).slice(0, 10).split("-");
  return corto ? `${d}/${m}` : `${d}/${m}/${y}`;
};
