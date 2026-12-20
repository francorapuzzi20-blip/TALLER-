import { COLORS } from "./theme";

// Todo es "presupuesto". Un presupuesto pasa a "aceptado" cuando el cliente lo aprueba
// (o cuando ya pagó algo). Solo los aceptados cuentan como deuda.
export const totalDoc = (doc) => (doc.documento_items || []).reduce((a, it) => a + Number(it.cantidad) * Number(it.precio_unitario), 0);
export const montoPagado = (doc) => (doc.pagos || []).reduce((a, p) => a + Number(p.monto), 0);
export const esAceptado = (doc) => doc.estado === "aceptado" || montoPagado(doc) > 0;
export const saldo = (doc) => (esAceptado(doc) ? Math.max(0, totalDoc(doc) - montoPagado(doc)) : 0);

export const estadoDoc = (doc) => {
  if (!esAceptado(doc)) return { key: "sin_aceptar", label: "Sin aceptar", fg: COLORS.steel, bg: "#20262B" };
  const total = totalDoc(doc);
  const pagado = montoPagado(doc);
  if (pagado <= 0) return { key: "no_pagado", label: "No pagado", fg: COLORS.expense, bg: "#2C1E1C" };
  if (pagado >= total) return { key: "pagado", label: "Pagado", fg: COLORS.income, bg: "#1E2A22" };
  return { key: "parcial", label: "Pago parcial", fg: COLORS.accent, bg: COLORS.accentDim };
};
