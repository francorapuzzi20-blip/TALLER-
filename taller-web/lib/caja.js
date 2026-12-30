import { supabase } from "./supabaseClient";
import { hoyLocal } from "./theme";
import { sumarDias } from "./turnos";

// Los dos lugares donde está la plata. Las transferencias y las tarjetas van a Mercado Pago.
export const LUGARES = [
  { id: "efectivo", label: "Efectivo en caja" },
  { id: "cuenta", label: "Mercado Pago" },
];
export const lugarDe = (forma) => (forma === "Efectivo" ? "efectivo" : forma === "Transferencia" || forma === "Tarjeta" ? "cuenta" : null);

// Supabase devuelve hasta 1000 filas por vez: se piden de a tandas para no perder ninguna.
async function traerTodo(armar) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await armar().range(desde, desde + 999);
    if (error) throw error;
    filas.push(...data);
    if (data.length < 1000) return filas;
  }
}

// ¿Esto pasó después de contar la plata? Lo anterior ya está incluido en lo que se contó.
// Por eso cargar hoy un trabajo viejo, con su fecha vieja, no cambia la caja.
const despues = (x, base) => x.fecha > base.fecha || (x.fecha === base.fecha && x.created_at > base.created_at);

// Devuelve, para cada lugar: la última vez que se contó (base), el saldo de hoy y el detalle desde entonces.
export function calcularCaja(cajaMovs, movimientos) {
  const hoy = hoyLocal();
  // Si el cliente le pagó directo al proveedor, esa plata nunca pasó por el taller.
  const propios = movimientos.filter((m) => !m.pagos?.proveedor_id && !m.proveedor_movs?.pago_id);
  const porLugar = {};
  for (const { id } of LUGARES) {
    const base = cajaMovs
      .filter((c) => c.tipo === "saldo" && c.lugar === id)
      .sort((a, b) => (a.fecha === b.fecha ? (a.created_at < b.created_at ? 1 : -1) : a.fecha < b.fecha ? 1 : -1))[0];
    if (!base) {
      porLugar[id] = { base: null, saldo: null, detalle: [], anteriores: [], sinForma: 0 };
      continue;
    }
    const vale = (x) => x.fecha <= hoy && despues(x, base);
    const todas = [
      ...propios.filter((m) => lugarDe(m.forma_pago) === id && m.fecha <= hoy).map((m) => ({ id: m.id, fecha: m.fecha, created_at: m.created_at, texto: m.concepto, monto: m.tipo === "ingreso" ? Number(m.monto) : -Number(m.monto) })),
      ...cajaMovs
        .filter((c) => c.tipo === "traspaso" && c.fecha <= hoy)
        .map((c) => {
          const sale = c.lugar === id;
          const otro = LUGARES.find((l) => l.id !== id).label;
          return { id: c.id, traspaso: true, fecha: c.fecha, created_at: c.created_at, texto: sale ? `Pasado a ${otro}` : `Pasado desde ${otro}`, monto: sale ? -Number(c.monto) : Number(c.monto) };
        }),
    ].sort((a, b) => (a.fecha === b.fecha ? (a.created_at < b.created_at ? -1 : 1) : a.fecha < b.fecha ? -1 : 1));
    const lineas = todas.filter(vale);
    // Lo último que ya estaba incluido en lo que se contó: se muestra, pero no suma ni resta.
    const anteriores = todas.filter((l) => !vale(l)).reverse().slice(0, 15);
    let saldo = Number(base.monto);
    const detalle = lineas.map((l) => ({ ...l, saldoLuego: (saldo += l.monto) })).reverse();
    porLugar[id] = { base, saldo, detalle, anteriores, sinForma: propios.filter((m) => !lugarDe(m.forma_pago) && vale(m)).length };
  }
  return porLugar;
}

export async function traerCaja() {
  const cajaMovs = await traerTodo(() => supabase.from("caja_movs").select("*").order("created_at").order("id"));
  const bases = cajaMovs.filter((c) => c.tipo === "saldo").map((c) => c.fecha).sort();
  const movimientos = bases.length
    ? await traerTodo(() => supabase.from("movimientos").select("id, tipo, concepto, monto, fecha, forma_pago, created_at, pagos(proveedor_id), proveedor_movs(pago_id)").gte("fecha", sumarDias(bases[0], -30)).order("created_at").order("id"))
    : [];
  return calcularCaja(cajaMovs, movimientos);
}
