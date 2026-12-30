"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, ChevronLeft, ChevronRight, Pencil, Trash2, Check, X, Search, Link2, Wallet, Banknote, CreditCard, Landmark } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, fmt, hoyLocal, CATEGORIAS, FORMAS_PAGO, parseMonto, fmtFecha } from "../../lib/theme";
import Shell from "../../components/Shell";
import Buscador, { opcionesPresupuestos } from "../../components/Buscador";
import { saldo } from "../../lib/docs";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const p2 = (n) => String(n).padStart(2, "0");
const shiftDate = (dateStr, delta) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return `${dt.getFullYear()}-${p2(dt.getMonth() + 1)}-${p2(dt.getDate())}`;
};
const shiftMonth = (dateStr, delta) => {
  const [y, m] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${p2(dt.getMonth() + 1)}-01`;
};
const nombreMes = (dateStr) => {
  const [y, m] = dateStr.split("-").map(Number);
  return `${MESES[m - 1]} ${y}`;
};
const nombreDia = (dateStr) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${DIAS[new Date(y, m - 1, d).getDay()]} ${p2(d)}/${p2(m)}/${y}`;
};

const ICONO_PAGO = { Efectivo: Banknote, Transferencia: Landmark, Tarjeta: CreditCard };

function Kpi({ label, value, tone, sub }) {
  return (
    <div style={{ background: `linear-gradient(135deg, ${tone}1f 0%, ${COLORS.panel} 70%)`, border: `1px solid ${tone}55`, borderRadius: 10, padding: "12px 14px", flex: 1, minWidth: 130 }}>
      <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 600, color: tone, ...MONO }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function Variacion({ actual, anterior, invertir }) {
  if (!anterior) return <span>sin datos del mes anterior</span>;
  const pct = Math.round(((actual - anterior) / anterior) * 100);
  const sube = pct > 0;
  const bueno = invertir ? !sube : sube;
  if (pct === 0) return <span>igual que el mes anterior</span>;
  return (
    <span style={{ color: bueno ? COLORS.income : COLORS.expense }}>
      {sube ? "▲" : "▼"} {Math.abs(pct)}% vs. mes anterior
    </span>
  );
}

export default function MovimientosPage() {
  const hoy = hoyLocal();
  const [movimientos, setMovimientos] = useState([]);
  const [docs, setDocs] = useState([]);
  const [provMovs, setProvMovs] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [vista, setVista] = useState("diario");
  const [dia, setDia] = useState(hoy);

  const [form, setForm] = useState({ tipo: "ingreso", fecha: hoy, concepto: "", monto: "", categoria: CATEGORIAS.ingreso[1], forma_pago: "Efectivo", documento_id: "" });
  const [editandoId, setEditandoId] = useState(null);
  const [edit, setEdit] = useState(null);
  const [borrandoId, setBorrandoId] = useState(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroCat, setFiltroCat] = useState("todas");

  const cargar = async () => {
    setCargando(true);
    const [m, d] = await Promise.all([
      supabase.from("movimientos").select("*").order("fecha", { ascending: false }).order("created_at", { ascending: false }),
      supabase.from("documentos").select("id, tipo, estado, fecha, cliente_nombre, auto_label, documento_items(*), pagos(*)").order("fecha", { ascending: false }),
    ]);
    const pm = await supabase.from("proveedor_movs").select("id, proveedor_id, tipo, monto, pago_id");
    setProvMovs(pm.data || []);
    setMovimientos(m.data || []);
    setDocs(d.data || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, []);

  const mes = dia.slice(0, 7);
  const mesAnterior = shiftMonth(dia, -1).slice(0, 7);
  const enRango = movimientos.filter((m) => (vista === "diario" ? m.fecha === dia : m.fecha.slice(0, 7) === mes));
  const suma = (lista, tipo) => lista.filter((m) => m.tipo === tipo).reduce((a, b) => a + Number(b.monto), 0);
  const ingresos = suma(enRango, "ingreso");
  const egresos = suma(enRango, "egreso");
  const delMesAnterior = movimientos.filter((m) => m.fecha.slice(0, 7) === mesAnterior);
  const ingresosAnt = suma(delMesAnterior, "ingreso");
  const egresosAnt = suma(delMesAnterior, "egreso");

  const teDeben = docs.reduce((a, d) => a + saldo(d), 0);
  // Igual que en Proveedores: un saldo a favor con uno no descuenta lo que se le debe a otro.
  const saldosProv = provMovs.reduce((acc, m) => ({ ...acc, [m.proveedor_id]: (acc[m.proveedor_id] || 0) + (m.tipo === "compra" ? Number(m.monto) : -Number(m.monto)) }), {});
  const pagosDirectos = new Set(provMovs.filter((m) => m.pago_id).map((m) => m.id));
  const debesProveedores = Object.values(saldosProv).reduce((a, x) => a + Math.max(0, x), 0);
  const deudores = docs.filter((d) => saldo(d) > 0).length;

  // Caja por forma de pago (lo que entró menos lo que salió con cada medio).
  const caja = FORMAS_PAGO.map((fp) => {
    const lista = enRango.filter((m) => (m.forma_pago || "Sin indicar") === fp);
    return { fp, entra: suma(lista, "ingreso"), sale: suma(lista, "egreso") };
  });
  const sinForma = enRango.filter((m) => !m.forma_pago);

  // Gastos por categoría.
  const porCategoria = CATEGORIAS.egreso
    .map((c) => ({ c, total: enRango.filter((m) => m.tipo === "egreso" && (m.categoria || "Otros gastos") === c).reduce((a, b) => a + Number(b.monto), 0) }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);
  const maxCat = Math.max(1, ...porCategoria.map((x) => x.total));

  const textoBusqueda = (m) => {
    const d = m.documento_id ? docs.find((x) => x.id === m.documento_id) : null;
    const t = `${m.concepto} ${m.categoria || ""} ${m.forma_pago || ""} ${d ? d.cliente_nombre + " " + (d.auto_label || "") : ""}`.toLowerCase();
    return t + " " + t.replace(/\s/g, "");
  };
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const qs = q.replace(/\s/g, "");
    return enRango.filter(
      (m) =>
        (filtroTipo === "todos" || m.tipo === filtroTipo) &&
        (filtroCat === "todas" || (m.categoria || "") === filtroCat) &&
        (!q || textoBusqueda(m).includes(q) || textoBusqueda(m).includes(qs))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enRango, busqueda, filtroTipo, filtroCat, docs]);

  const docLabel = (d) => `Presupuesto ${fmtFecha(d.fecha, true)} · ${d.cliente_nombre}${d.auto_label ? " · " + d.auto_label : ""}`;
  const docPorId = Object.fromEntries(docs.map((d) => [d.id, d]));

  const cambiarTipo = (f, set, tipo) => set({ ...f, tipo, categoria: CATEGORIAS[tipo][tipo === "ingreso" ? 1 : 0], documento_id: tipo === "ingreso" ? "" : f.documento_id });

  const ocupado = useRef(false);
  const agregar = async () => {
    if (ocupado.current) return;
    const monto = parseMonto(form.monto);
    if (!form.concepto.trim() || !(monto > 0)) {
      alert("Completá el concepto y un monto válido.");
      return;
    }
    ocupado.current = true;
    const { error } = await supabase.from("movimientos").insert({
      tipo: form.tipo,
      concepto: form.concepto.trim(),
      monto,
      fecha: form.fecha,
      categoria: form.categoria,
      forma_pago: form.forma_pago,
      documento_id: form.documento_id || null,
    });
    ocupado.current = false;
    if (!error) {
      setForm({ ...form, concepto: "", monto: "", documento_id: "" });
      cargar();
    } else alert("Error al guardar: " + error.message);
  };

  const empezarEdicion = (m) => {
    setEditandoId(m.id);
    setEdit({ tipo: m.tipo, fecha: m.fecha, concepto: m.concepto, monto: String(m.monto), categoria: m.categoria || CATEGORIAS[m.tipo][0], forma_pago: m.forma_pago || "Efectivo", documento_id: m.documento_id || "" });
  };

  const guardarEdicion = async (id) => {
    const monto = parseMonto(edit.monto);
    if (!edit.concepto.trim() || !(monto > 0)) return;
    const { error } = await supabase
      .from("movimientos")
      .update({ tipo: edit.tipo, concepto: edit.concepto.trim(), monto, fecha: edit.fecha, categoria: edit.categoria, forma_pago: edit.forma_pago, documento_id: edit.documento_id || null })
      .eq("id", id);
    if (!error) {
      setEditandoId(null);
      cargar();
    } else alert("Error al guardar: " + error.message);
  };

  const borrar = async (id) => {
    const { error } = await supabase.from("movimientos").delete().eq("id", id);
    setBorrandoId(null);
    if (!error) cargar();
    else alert("Error al borrar: " + error.message);
  };

  const inputStyle = { background: COLORS.panelAlt, border: `1px solid ${COLORS.border}`, color: COLORS.text, borderRadius: 6, padding: "8px 10px", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box" };
  const grilla = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 };
  const label = { display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: COLORS.textMuted };
  const chip = (activo, color = COLORS.accent) => ({ fontSize: 13, padding: "6px 12px", borderRadius: 6, cursor: "pointer", border: `1px solid ${activo ? color : COLORS.border}`, background: activo ? `${color}22` : "transparent", color: activo ? color : COLORS.textMuted, ...HEAD });
  const btnChico = (color, fondo) => ({ display: "flex", alignItems: "center", gap: 4, fontSize: 12, padding: "6px 10px", borderRadius: 6, border: `1px solid ${color}`, background: fondo || "transparent", color, cursor: "pointer" });

  const camposMovimiento = (f, set) => (
    <div style={grilla}>
      <label style={label}>
        Tipo
        <select value={f.tipo} onChange={(e) => cambiarTipo(f, set, e.target.value)} style={inputStyle}>
          <option value="ingreso">Ingreso</option>
          <option value="egreso">Egreso (gasto)</option>
        </select>
      </label>
      <div style={{ ...label, gridColumn: "1 / -1" }}>
        Fecha
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <button type="button" onClick={() => set({ ...f, fecha: hoy })} style={chip(f.fecha === hoy)}>
            Hoy
          </button>
          <button type="button" onClick={() => set({ ...f, fecha: shiftDate(hoy, -1) })} style={chip(f.fecha === shiftDate(hoy, -1))}>
            Ayer
          </button>
          <label style={{ ...chip(f.fecha !== hoy && f.fecha !== shiftDate(hoy, -1)), position: "relative", display: "inline-flex", alignItems: "center", gap: 4 }}>
            {f.fecha !== hoy && f.fecha !== shiftDate(hoy, -1) ? fmtFecha(f.fecha) : "Otra fecha"}
            <input
              type="date"
              value={f.fecha}
              onChange={(e) => e.target.value && set({ ...f, fecha: e.target.value })}
              onClick={(e) => e.currentTarget.showPicker && e.currentTarget.showPicker()}
              style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }}
            />
          </label>
        </div>
      </div>
      <label style={{ ...label, gridColumn: "1 / -1" }}>
        Concepto
        <input value={f.concepto} onChange={(e) => set({ ...f, concepto: e.target.value })} placeholder={f.tipo === "ingreso" ? "Ej: Seña de un trabajo" : "Ej: Pastillas de freno"} style={inputStyle} />
      </label>
      <label style={label}>
        Monto
        <input value={f.monto} onChange={(e) => set({ ...f, monto: e.target.value })} placeholder="85.000" inputMode="decimal" style={inputStyle} />
      </label>
      <label style={label}>
        Categoría
        <select value={f.categoria} onChange={(e) => set({ ...f, categoria: e.target.value })} style={inputStyle}>
          {CATEGORIAS[f.tipo].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label style={label}>
        Forma de pago
        <select value={f.forma_pago} onChange={(e) => set({ ...f, forma_pago: e.target.value })} style={inputStyle}>
          {FORMAS_PAGO.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {f.tipo === "egreso" && (
        <div style={{ ...label, gridColumn: "1 / -1" }}>
          ¿Es un gasto de un trabajo? (opcional)
          <Buscador options={opcionesPresupuestos(docs, fmtFecha)} value={f.documento_id} onChange={(v) => set({ ...f, documento_id: v })} placeholder="Escribí cliente, patente o trabajo" />
        </div>
      )}
    </div>
  );

  return (
    <Shell title="Ingresos y egresos">
      {/* Selector de vista y período */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        <button onClick={() => setVista("diario")} style={chip(vista === "diario")}>
          Día
        </button>
        <button onClick={() => setVista("mensual")} style={chip(vista === "mensual")}>
          Mes
        </button>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginLeft: "auto", maxWidth: "100%" }}>
          <button onClick={() => setDia((d) => (vista === "diario" ? shiftDate(d, -1) : shiftMonth(d, -1)))} style={{ padding: 6, border: `1px solid ${COLORS.border}`, borderRadius: 6, color: COLORS.textMuted, background: "transparent", cursor: "pointer" }}>
            <ChevronLeft size={16} />
          </button>
          <span style={{ fontSize: 14, color: COLORS.text, minWidth: 110, textAlign: "center", ...HEAD }}>
            {vista === "diario" ? (dia === hoy ? "Hoy" : nombreDia(dia)) : nombreMes(dia)}
          </span>
          <button onClick={() => setDia((d) => (vista === "diario" ? shiftDate(d, 1) : shiftMonth(d, 1)))} style={{ padding: 6, border: `1px solid ${COLORS.border}`, borderRadius: 6, color: COLORS.textMuted, background: "transparent", cursor: "pointer" }}>
            <ChevronRight size={16} />
          </button>
          {vista === "diario" && <input type="date" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} style={{ ...inputStyle, width: "auto", colorScheme: "dark", padding: "6px 8px" }} />}
          {dia !== hoy && (
            <button onClick={() => setDia(hoy)} style={chip(false)}>
              Volver a hoy
            </button>
          )}
        </div>
      </div>

      {/* Números */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 16 }}>
        <Kpi label={vista === "diario" ? "Entró en el día" : "Entró en el mes"} value={fmt(ingresos)} tone={COLORS.income} sub={vista === "mensual" ? <Variacion actual={ingresos} anterior={ingresosAnt} /> : null} />
        <Kpi label={vista === "diario" ? "Salió en el día" : "Salió en el mes"} value={fmt(egresos)} tone={COLORS.expense} sub={vista === "mensual" ? <Variacion actual={egresos} anterior={egresosAnt} invertir /> : null} />
        <Kpi label={vista === "diario" ? "Resultado del día" : "Resultado del mes"} value={fmt(ingresos - egresos)} tone={ingresos - egresos >= 0 ? COLORS.income : COLORS.expense} sub="lo que entró menos lo que salió (la plata que hay está en Caja)" />
        <Kpi label="Te deben" value={fmt(teDeben)} tone={COLORS.accent} sub={`${deudores} presupuesto${deudores === 1 ? "" : "s"} con saldo`} />
        <Kpi label="Debés a proveedores" value={fmt(Math.max(0, debesProveedores))} tone={COLORS.expense} sub="cuentas corrientes" />
      </div>

      {/* Caja por forma de pago y gastos por categoría */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div style={{ flex: 1, minWidth: 260, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: COLORS.text, marginBottom: 10, ...HEAD }}>
            <Wallet size={15} /> Entró y salió por forma de pago
          </div>
          {caja.map(({ fp, entra, sale }) => {
            const Ico = ICONO_PAGO[fp];
            return (
              <div key={fp} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "6px 0", fontSize: 13, borderTop: `1px solid ${COLORS.border}` }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6, color: COLORS.text }}>
                  <Ico size={14} color={COLORS.textMuted} /> {fp}
                </span>
                <span style={{ ...MONO, fontSize: 12, color: COLORS.textMuted }}>
                  <span style={{ color: COLORS.income }}>+{fmt(entra)}</span> <span style={{ color: COLORS.expense }}>−{fmt(sale)}</span>{" "}
                  <span style={{ color: COLORS.text }}>= {fmt(entra - sale)}</span>
                </span>
              </div>
            );
          })}
          {sinForma.length > 0 && <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 6 }}>{sinForma.length} movimiento(s) sin forma de pago indicada (cargados antes del cambio).</div>}
        </div>

        <div style={{ flex: 1, minWidth: 260, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 13, color: COLORS.text, marginBottom: 10, ...HEAD }}>En qué se fue la plata</div>
          {porCategoria.length === 0 ? (
            <div style={{ fontSize: 13, color: COLORS.textMuted }}>No hay gastos en este período.</div>
          ) : (
            porCategoria.map(({ c, total }) => (
              <div key={c} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: COLORS.text, marginBottom: 3 }}>
                  <span>{c}</span>
                  <span style={MONO}>{fmt(total)}</span>
                </div>
                <div style={{ height: 6, borderRadius: 3, background: COLORS.panelAlt }}>
                  <div style={{ width: `${(total / maxCat) * 100}%`, height: "100%", borderRadius: 3, background: COLORS.expense }} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Formulario */}
      <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>Cargar movimiento</div>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 14, marginBottom: 20 }}>
        {camposMovimiento(form, setForm)}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11, color: COLORS.textMuted }}>{form.tipo === "ingreso" ? "Los cobros de trabajos se cargan solos cuando registrás un pago en el presupuesto." : "Si el gasto es de un trabajo, elegilo en el campo de arriba."}</span>
          <button onClick={agregar} style={{ display: "flex", alignItems: "center", gap: 6, background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "9px 16px", fontSize: 14, cursor: "pointer", ...HEAD }}>
            <Plus size={15} /> Registrar
          </button>
        </div>
      </div>

      {/* Búsqueda y filtros */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10, alignItems: "center" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 180 }}>
          <Search size={14} color={COLORS.textMuted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar: concepto, cliente, patente, categoría o forma de pago" style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
        <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} style={{ ...inputStyle, width: "auto" }}>
          <option value="todos">Todos</option>
          <option value="ingreso">Solo ingresos</option>
          <option value="egreso">Solo gastos</option>
        </select>
        <select value={filtroCat} onChange={(e) => setFiltroCat(e.target.value)} style={{ ...inputStyle, width: "auto" }}>
          <option value="todas">Todas las categorías</option>
          {[...CATEGORIAS.ingreso, ...CATEGORIAS.egreso].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      <div style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 10 }}>
        Busca dentro de {vista === "diario" ? "el día" : "el mes"} elegido. Escribí cualquier parte del texto: un nombre de cliente ("Juan"), una patente ("AB 123"), lo que compraste ("pastillas"), una categoría ("alquiler") o la forma de pago ("efectivo").
      </div>

      {/* Lista */}
      {cargando ? (
        <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>
      ) : (
        <div style={{ borderRadius: 8, overflow: "hidden", border: `1px solid ${COLORS.border}` }}>
          {visibles.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, background: COLORS.panel, fontSize: 14 }}>
              {enRango.length === 0 ? "No hay movimientos en este período" : "Ningún movimiento coincide con la búsqueda"}
            </div>
          )}
          {visibles.map((m, i) => {
            const automatico = !!m.pago_id || !!m.prov_mov_id;
            // Si el cliente le pagó directo al proveedor, el pago se maneja desde el presupuesto.
            const origen = m.prov_mov_id && !pagosDirectos.has(m.prov_mov_id) ? "proveedores" : "presupuesto";
            const doc = m.documento_id ? docPorId[m.documento_id] : null;
            return (
              <div key={m.id} style={{ padding: "12px 16px", background: COLORS.panel, borderTop: i ? `1px solid ${COLORS.border}` : "none" }}>
                {editandoId === m.id ? (
                  <div>
                    {camposMovimiento(edit, setEdit)}
                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      <button onClick={() => guardarEdicion(m.id)} style={btnChico("#1A1204", COLORS.accent)}>
                        <Check size={14} /> Guardar
                      </button>
                      <button onClick={() => setEditandoId(null)} style={btnChico(COLORS.textMuted)}>
                        <X size={14} /> Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, color: COLORS.text }}>{m.concepto}</div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4, fontSize: 11, color: COLORS.textMuted }}>
                        <span style={MONO}>{fmtFecha(m.fecha, true)}</span>
                        {m.categoria && <span style={{ padding: "1px 6px", borderRadius: 4, background: COLORS.panelAlt }}>{m.categoria}</span>}
                        {m.forma_pago && <span style={{ padding: "1px 6px", borderRadius: 4, background: COLORS.panelAlt }}>{m.forma_pago}</span>}
                        {automatico && (
                          <span style={{ display: "flex", alignItems: "center", gap: 3, padding: "1px 6px", borderRadius: 4, background: COLORS.incomeDim, color: COLORS.income }}>
                            <Link2 size={10} /> Automático desde {origen}
                          </span>
                        )}
                        {!automatico && doc && (
                          <span style={{ display: "flex", alignItems: "center", gap: 3, padding: "1px 6px", borderRadius: 4, background: COLORS.accentDim, color: COLORS.accent }}>
                            <Link2 size={10} /> {docLabel(doc)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ ...MONO, fontSize: 14, whiteSpace: "nowrap", color: m.tipo === "ingreso" ? COLORS.income : COLORS.expense }}>
                      {m.tipo === "ingreso" ? "+" : "−"}
                      {fmt(m.monto)}
                    </div>
                    {automatico ? (
                      <span title={`Se edita desde ${origen}`} style={{ fontSize: 10, color: COLORS.textMuted, width: 56, textAlign: "center" }}>
                        se edita en {origen}
                      </span>
                    ) : borrandoId === m.id ? (
                      <div style={{ display: "flex", gap: 4 }}>
                        <button onClick={() => borrar(m.id)} style={btnChico("#fff", COLORS.expense)}>
                          Borrar
                        </button>
                        <button onClick={() => setBorrandoId(null)} style={btnChico(COLORS.textMuted)}>
                          No
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", gap: 2 }}>
                        <button onClick={() => empezarEdicion(m)} title="Editar" style={{ background: "transparent", border: "none", color: COLORS.textMuted, padding: 4, cursor: "pointer" }}>
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => setBorrandoId(m.id)} title="Borrar" style={{ background: "transparent", border: "none", color: COLORS.expense, padding: 4, cursor: "pointer" }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
