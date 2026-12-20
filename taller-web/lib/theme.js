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

export const fmt = (n) => "$" + Number(n || 0).toLocaleString("es-AR");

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
export const nombreAuto = (a) => `${a?.marca || ""} ${a?.modelo || ""}`.trim() || "Auto";
