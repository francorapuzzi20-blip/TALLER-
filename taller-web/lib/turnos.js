import { supabase } from "./supabaseClient";
import { hoyLocal } from "./theme";

// Con cuántos días de anticipación se avisan los turnos.
export const DIAS_AVISO = 3;

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export function sumarDias(fecha, n) {
  const [y, m, d] = fecha.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  const p = (x) => String(x).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

export function fechaLinda(fecha, hoy) {
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  const [y, m, d] = fecha.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const p = (x) => String(x).padStart(2, "0");
  return `${DIAS[dt.getDay()]} ${p(d)}/${p(m)}${y !== Number(hoy.slice(0, 4)) ? "/" + y : ""}`;
}

// Arma el link de WhatsApp a partir de un teléfono argentino.
export function linkWhatsApp(tel, texto) {
  let n = String(tel || "").replace(/\D/g, "");
  if (!n) return null;
  if (n.startsWith("0")) n = n.slice(1);
  if (!n.startsWith("54")) n = "549" + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

function cuandoTexto(fecha, hoy) {
  const f = fechaLinda(fecha, hoy);
  if (f === "Hoy") return "hoy";
  if (f === "Mañana") return "mañana";
  return "el " + f;
}

export const mensajeTurno = (t, hoy) =>
  `Hola ${t.cliente_nombre || ""}! Te recordamos tu turno en el taller ${cuandoTexto(t.fecha, hoy)} a las ${String(t.hora || "").slice(0, 5)} hs${t.servicio ? " (" + t.servicio + ")" : ""}. ¡Te esperamos!`;

// Turnos de hoy y de los próximos días, en orden.
export async function traerTurnosProximos() {
  const hoy = hoyLocal();
  const { data, error } = await supabase.from("turnos").select("*").gte("fecha", hoy).lte("fecha", sumarDias(hoy, DIAS_AVISO)).order("fecha").order("hora");
  if (error) throw error;
  return data || [];
}

// Avisa al menú que los turnos cambiaron, para que actualice el número.
export const avisarCambioTurnos = () => window.dispatchEvent(new Event("turnos-cambio"));
