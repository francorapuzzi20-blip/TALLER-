"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, Phone, ChevronRight, ArrowLeft, Truck, ShoppingCart, HandCoins, Trash2, Search, Pencil, Check, X, Paperclip, Image as ImagenIcon } from "lucide-react";
import { subirComprobante, urlComprobante, borrarComprobantes } from "../../lib/comprobantes";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, fmt, hoyLocal, FORMAS_PAGO, parseMonto, fmtFecha } from "../../lib/theme";
import Shell from "../../components/Shell";
import Buscador, { opcionesPresupuestos } from "../../components/Buscador";

const card = { background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 10 };
const inputStyle = { background: COLORS.panelAlt, border: `1px solid ${COLORS.border}`, color: COLORS.text, borderRadius: 6, padding: "8px 10px", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box" };
const label = { display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: COLORS.textMuted };
const chip = (activo, color = COLORS.accent) => ({ fontSize: 13, padding: "6px 12px", borderRadius: 6, cursor: "pointer", border: `1px solid ${activo ? color : COLORS.border}`, background: activo ? `${color}22` : "transparent", color: activo ? color : COLORS.textMuted, ...HEAD });

const ayer = (hoy) => {
  const [y, m, d] = hoy.split("-").map(Number);
  const dt = new Date(y, m - 1, d - 1);
  const p = (n) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
};

// Saldo = compras − pagos (lo que le debés al proveedor).
const saldoDe = (movs) => movs.reduce((a, m) => a + (m.tipo === "compra" ? Number(m.monto) : -Number(m.monto)), 0);

function SelectorFecha({ valor, onChange }) {
  const hoy = hoyLocal();
  const otra = valor !== hoy && valor !== ayer(hoy);
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      <button type="button" onClick={() => onChange(hoy)} style={chip(valor === hoy)}>
        Hoy
      </button>
      <button type="button" onClick={() => onChange(ayer(hoy))} style={chip(valor === ayer(hoy))}>
        Ayer
      </button>
      <label style={{ ...chip(otra), position: "relative", display: "inline-flex", alignItems: "center" }}>
        {otra ? fmtFecha(valor) : "Otra fecha"}
        <input
          type="date"
          value={valor}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => e.currentTarget.showPicker && e.currentTarget.showPicker()}
          style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", width: "100%" }}
        />
      </label>
    </div>
  );
}

export default function ProveedoresPage() {
  const [proveedores, setProveedores] = useState([]);
  const [movs, setMovs] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [abiertoId, setAbiertoId] = useState(null);

  const cargar = async () => {
    setCargando(true);
    const [p, m] = await Promise.all([
      supabase.from("proveedores").select("*").order("nombre"),
      supabase.from("proveedor_movs").select("*").order("fecha", { ascending: true }).order("created_at", { ascending: true }),
    ]);
    setProveedores(p.data || []);
    setMovs(m.data || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, []);

  const agregar = async () => {
    if (!nombre.trim()) return;
    const { error } = await supabase.from("proveedores").insert({ nombre: nombre.trim(), telefono: telefono.trim() || null });
    if (!error) {
      setNombre("");
      setTelefono("");
      cargar();
    } else alert("Error al guardar: " + error.message);
  };

  const movsDe = (id) => movs.filter((m) => m.proveedor_id === id);
  const deudaTotal = proveedores.reduce((a, p) => a + Math.max(0, saldoDe(movsDe(p.id))), 0);
  const q = busqueda.trim().toLowerCase();
  const visibles = proveedores.filter((p) => !q || `${p.nombre} ${p.telefono || ""}`.toLowerCase().includes(q));

  const abierto = proveedores.find((p) => p.id === abiertoId);
  if (abierto) {
    return (
      <Shell title={abierto.nombre}>
        <CuentaProveedor proveedor={abierto} movs={movsDe(abierto.id)} onVolver={() => setAbiertoId(null)} onCambio={cargar} />
      </Shell>
    );
  }

  return (
    <Shell title="Proveedores">
      <div style={{ ...card, padding: "14px 16px", marginBottom: 16, background: `linear-gradient(135deg, ${COLORS.expense}1f 0%, ${COLORS.panel} 70%)`, borderColor: `${COLORS.expense}55` }}>
        <div style={{ fontSize: 12, color: COLORS.textMuted, ...HEAD }}>Le debés a proveedores (total)</div>
        <div style={{ fontSize: 24, fontWeight: 600, color: COLORS.expense, ...MONO }}>{fmt(deudaTotal)}</div>
      </div>

      <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>Agregar proveedor</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (ej: Repuestos El Gringo)" style={{ ...inputStyle, flex: 2, minWidth: 180, width: "auto" }} />
        <input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Teléfono (opcional)" type="tel" inputMode="tel" style={{ ...inputStyle, flex: 1, minWidth: 130, width: "auto" }} />
        <button onClick={agregar} style={{ display: "flex", alignItems: "center", gap: 6, background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "8px 14px", fontSize: 14, cursor: "pointer", ...HEAD }}>
          <Plus size={15} /> Agregar
        </button>
      </div>

      {proveedores.length > 4 && (
        <div style={{ position: "relative", marginBottom: 10 }}>
          <Search size={14} color={COLORS.textMuted} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar proveedor" style={{ ...inputStyle, paddingLeft: 30 }} />
        </div>
      )}

      {cargando ? (
        <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>
      ) : (
        <div style={{ ...card, overflow: "hidden" }}>
          {visibles.length === 0 && <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, fontSize: 14 }}>{proveedores.length ? "Ningún proveedor coincide" : "Todavía no hay proveedores cargados"}</div>}
          {visibles.map((p, i) => {
            const s = saldoDe(movsDe(p.id));
            return (
              <button
                key={p.id}
                onClick={() => setAbiertoId(p.id)}
                style={{ width: "100%", textAlign: "left", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "12px 16px", background: "transparent", border: "none", borderTop: i ? `1px solid ${COLORS.border}` : "none" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Truck size={16} color={COLORS.steel} />
                  <div>
                    <div style={{ fontSize: 14, color: COLORS.text }}>{p.nombre}</div>
                    {p.telefono && (
                      <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: COLORS.textMuted }}>
                        <Phone size={10} /> {p.telefono}
                      </div>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 14, color: s > 0 ? COLORS.expense : s < 0 ? COLORS.income : COLORS.textMuted, ...MONO }}>{fmt(Math.abs(s))}</div>
                    <div style={{ fontSize: 10, color: COLORS.textMuted }}>{s > 0 ? "le debés" : s < 0 ? "a tu favor" : "al día"}</div>
                  </div>
                  <ChevronRight size={16} color={COLORS.textMuted} />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </Shell>
  );
}

function CuentaProveedor({ proveedor, movs, onVolver, onCambio }) {
  const hoy = hoyLocal();
  const [docs, setDocs] = useState([]);
  const [modo, setModo] = useState(null); // "compra" | "pago" | null
  const [form, setForm] = useState({ fecha: hoy, concepto: "", monto: "", forma_pago: "Efectivo", documento_id: "" });
  const [borrandoId, setBorrandoId] = useState(null);
  const [archivoNuevo, setArchivoNuevo] = useState(null);
  const [subiendoId, setSubiendoId] = useState(null);
  const [borrandoProv, setBorrandoProv] = useState(false);
  const [editandoDatos, setEditandoDatos] = useState(false);
  const [datos, setDatos] = useState({ nombre: proveedor.nombre, telefono: proveedor.telefono || "" });

  useEffect(() => {
    supabase
      .from("documentos")
      .select("id, fecha, cliente_nombre, auto_label, documento_items(descripcion)")
      .order("fecha", { ascending: false })
      .then(({ data }) => setDocs(data || []));
  }, []);

  const compras = movs.filter((m) => m.tipo === "compra").reduce((a, m) => a + Number(m.monto), 0);
  const pagos = movs.filter((m) => m.tipo === "pago").reduce((a, m) => a + Number(m.monto), 0);
  const saldo = compras - pagos;

  // Saldo después de cada movimiento, para ver cómo fue la cuenta.
  let acumulado = 0;
  const conSaldo = movs.map((m) => {
    acumulado += m.tipo === "compra" ? Number(m.monto) : -Number(m.monto);
    return { ...m, saldoLuego: acumulado };
  });
  const historial = [...conSaldo].reverse();

  const abrir = (tipo) => {
    setModo(tipo);
    setArchivoNuevo(null);
    setForm({ fecha: hoy, concepto: "", monto: tipo === "pago" && saldo > 0 ? String(saldo) : "", forma_pago: "Efectivo", documento_id: "" });
  };

  const ocupado = useRef(false);
  const guardar = async () => {
    if (ocupado.current) return;
    const monto = parseMonto(form.monto);
    if (!(monto > 0)) {
      alert("Poné un monto válido.");
      return;
    }
    ocupado.current = true;
    const { data: nuevo, error } = await supabase
      .from("proveedor_movs")
      .insert({
        proveedor_id: proveedor.id,
        tipo: modo,
        fecha: form.fecha,
        concepto: form.concepto.trim() || null,
        monto,
        forma_pago: modo === "pago" ? form.forma_pago : null,
        documento_id: modo === "compra" && form.documento_id ? form.documento_id : null,
      })
      .select()
      .single();
    if (error) {
      ocupado.current = false;
      alert("Error al guardar: " + error.message);
      return;
    }
    if (modo === "pago" && archivoNuevo && nuevo) {
      try {
        const ruta = await subirComprobante(proveedor.id, nuevo.id, archivoNuevo);
        await supabase.from("proveedor_movs").update({ comprobante: ruta }).eq("id", nuevo.id);
      } catch (e) {
        alert("El pago se guardó, pero la captura no se pudo subir: " + (e.message || e));
      }
    }
    ocupado.current = false;
    setArchivoNuevo(null);
    setModo(null);
    onCambio();
  };

  const borrar = async (id) => {
    const ruta = movs.find((m) => m.id === id)?.comprobante;
    const { error } = await supabase.from("proveedor_movs").delete().eq("id", id);
    setBorrandoId(null);
    if (!error) {
      await borrarComprobantes([ruta]);
      onCambio();
    }
    else alert("Error al borrar: " + error.message);
  };

  const adjuntar = async (m, file) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      alert("El archivo es muy pesado. Probá con otra foto.");
      return;
    }
    setSubiendoId(m.id);
    try {
      const ruta = await subirComprobante(proveedor.id, m.id, file);
      const { error } = await supabase.from("proveedor_movs").update({ comprobante: ruta }).eq("id", m.id);
      if (error) throw error;
      await borrarComprobantes([m.comprobante]);
      onCambio();
    } catch (e) {
      alert("No se pudo subir la captura: " + (e.message || e));
    }
    setSubiendoId(null);
  };

  const verComprobante = async (ruta) => {
    const ventana = window.open("", "_blank");
    try {
      const url = await urlComprobante(ruta);
      if (ventana) ventana.location.href = url;
      else window.location.href = url;
    } catch (e) {
      ventana?.close();
      alert("No se pudo abrir la captura: " + (e.message || e));
    }
  };

  const quitarComprobante = async (m) => {
    const { error } = await supabase.from("proveedor_movs").update({ comprobante: null }).eq("id", m.id);
    if (!error) {
      await borrarComprobantes([m.comprobante]);
      onCambio();
    }
  };

  const guardarDatos = async () => {
    if (!datos.nombre.trim()) return;
    const { error } = await supabase.from("proveedores").update({ nombre: datos.nombre.trim(), telefono: datos.telefono.trim() || null }).eq("id", proveedor.id);
    if (!error) {
      setEditandoDatos(false);
      onCambio();
    }
  };

  const borrarProveedor = async () => {
    const rutas = movs.map((m) => m.comprobante);
    const { error } = await supabase.from("proveedores").delete().eq("id", proveedor.id);
    if (!error) {
      await borrarComprobantes(rutas);
      onVolver();
      onCambio();
    } else alert("Error al borrar: " + error.message);
  };

  const docLabel = (d) => `${fmtFecha(d.fecha, true)} · ${d.cliente_nombre}${d.auto_label ? " · " + d.auto_label : ""}`;
  const docPorId = Object.fromEntries(docs.map((d) => [d.id, d]));
  const boton = (color, fondo) => ({ display: "flex", alignItems: "center", gap: 6, padding: "10px 14px", borderRadius: 8, border: `1px solid ${color}`, background: fondo || "transparent", color, fontSize: 14, cursor: "pointer", flex: 1, justifyContent: "center", ...HEAD });

  return (
    <div>
      <button onClick={onVolver} style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "none", color: COLORS.textMuted, fontSize: 14, marginBottom: 16, cursor: "pointer", padding: 0 }}>
        <ArrowLeft size={15} /> Volver a proveedores
      </button>

      <div style={{ ...card, padding: 16, marginBottom: 16 }}>
        {editandoDatos ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            <input value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} style={{ ...inputStyle, flex: 2, minWidth: 160, width: "auto" }} />
            <input value={datos.telefono} onChange={(e) => setDatos({ ...datos, telefono: e.target.value })} placeholder="Teléfono" type="tel" inputMode="tel" style={{ ...inputStyle, flex: 1, minWidth: 120, width: "auto" }} />
            <button onClick={guardarDatos} style={{ ...boton("#1A1204", COLORS.accent), flex: "none" }}>
              <Check size={14} />
            </button>
            <button onClick={() => setEditandoDatos(false)} style={{ ...boton(COLORS.textMuted), flex: "none" }}>
              <X size={14} />
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 18, color: COLORS.text, ...HEAD }}>{proveedor.nombre}</div>
              {proveedor.telefono && (
                <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: COLORS.textMuted }}>
                  <Phone size={12} /> {proveedor.telefono}
                </div>
              )}
            </div>
            <button onClick={() => setEditandoDatos(true)} title="Editar datos" style={{ background: "transparent", border: "none", color: COLORS.textMuted, cursor: "pointer", padding: 4 }}>
              <Pencil size={15} />
            </button>
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: 13 }}>
          <div>
            <div style={{ color: COLORS.textMuted }}>Compras</div>
            <div style={{ color: COLORS.text, fontSize: 16, ...MONO }}>{fmt(compras)}</div>
          </div>
          <div>
            <div style={{ color: COLORS.textMuted }}>Pagado</div>
            <div style={{ color: COLORS.income, fontSize: 16, ...MONO }}>{fmt(pagos)}</div>
          </div>
          <div>
            <div style={{ color: COLORS.textMuted }}>{saldo >= 0 ? "Le debés" : "A tu favor"}</div>
            <div style={{ color: saldo > 0 ? COLORS.expense : COLORS.income, fontSize: 20, fontWeight: 600, ...MONO }}>{fmt(Math.abs(saldo))}</div>
          </div>
        </div>
      </div>

      {!modo && (
        <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
          <button onClick={() => abrir("compra")} style={boton(COLORS.expense)}>
            <ShoppingCart size={16} /> Cargar compra
          </button>
          <button onClick={() => abrir("pago")} style={boton(COLORS.income)}>
            <HandCoins size={16} /> Cargar pago
          </button>
        </div>
      )}

      {modo && (
        <div style={{ ...card, padding: 14, marginBottom: 16, borderColor: modo === "compra" ? `${COLORS.expense}88` : `${COLORS.income}88` }}>
          <div style={{ fontSize: 14, color: modo === "compra" ? COLORS.expense : COLORS.income, marginBottom: 10, ...HEAD }}>
            {modo === "compra" ? "Nueva compra (suma a lo que le debés)" : "Nuevo pago (resta a lo que le debés)"}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
            <div style={{ ...label, gridColumn: "1 / -1" }}>
              Fecha
              <SelectorFecha valor={form.fecha} onChange={(v) => setForm({ ...form, fecha: v })} />
            </div>
            <label style={{ ...label, gridColumn: "1 / -1" }}>
              {modo === "compra" ? "Qué compraste" : "Detalle (opcional)"}
              <input value={form.concepto} onChange={(e) => setForm({ ...form, concepto: e.target.value })} placeholder={modo === "compra" ? "Ej: Pastillas y discos Hilux" : "Ej: Pago parcial"} style={inputStyle} />
            </label>
            <label style={label}>
              Monto
              <input value={form.monto} onChange={(e) => setForm({ ...form, monto: e.target.value })} placeholder="85.000" inputMode="decimal" style={inputStyle} />
            </label>
            {modo === "pago" && (
              <label style={label}>
                Forma de pago
                <select value={form.forma_pago} onChange={(e) => setForm({ ...form, forma_pago: e.target.value })} style={inputStyle}>
                  {FORMAS_PAGO.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
            )}
            {modo === "compra" && (
              <div style={{ ...label, gridColumn: "1 / -1" }}>
                ¿Es para un trabajo? (opcional, suma a los costos de ese presupuesto)
                <Buscador options={opcionesPresupuestos(docs, fmtFecha)} value={form.documento_id} onChange={(v) => setForm({ ...form, documento_id: v })} placeholder="Escribí cliente, patente o trabajo" />
              </div>
            )}
          </div>
          {modo === "pago" && (
            <div style={{ marginTop: 10 }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, padding: "7px 12px", borderRadius: 6, border: `1px dashed ${COLORS.border}`, color: archivoNuevo ? COLORS.accent : COLORS.textMuted, cursor: "pointer" }}>
                <Paperclip size={14} /> {archivoNuevo ? archivoNuevo.name : "Adjuntar captura de la transferencia (opcional)"}
                <input type="file" accept="image/*,application/pdf" style={{ display: "none" }} onChange={(e) => setArchivoNuevo(e.target.files?.[0] || null)} />
              </label>
              {archivoNuevo && (
                <button onClick={() => setArchivoNuevo(null)} style={{ marginLeft: 8, fontSize: 12, background: "transparent", border: "none", color: COLORS.textMuted, cursor: "pointer" }}>
                  Quitar
                </button>
              )}
            </div>
          )}
          {modo === "pago" && <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 8 }}>El pago se carga solo como gasto en Ingresos y egresos.</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button onClick={guardar} style={{ ...boton("#1A1204", COLORS.accent), flex: "none" }}>
              <Check size={15} /> Guardar
            </button>
            <button onClick={() => setModo(null)} style={{ ...boton(COLORS.textMuted), flex: "none" }}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 8, ...HEAD }}>Cuenta corriente</div>
      <div style={{ ...card, overflow: "hidden", marginBottom: 20 }}>
        {historial.length === 0 && <div style={{ padding: 20, textAlign: "center", fontSize: 13, color: COLORS.textMuted }}>Todavía no hay compras ni pagos con este proveedor.</div>}
        {historial.map((m, i) => {
          const doc = m.documento_id ? docPorId[m.documento_id] : null;
          return (
            <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: i ? `1px solid ${COLORS.border}` : "none" }}>
              {m.tipo === "compra" ? <ShoppingCart size={15} color={COLORS.expense} /> : <HandCoins size={15} color={COLORS.income} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, color: COLORS.text }}>{m.concepto || (m.tipo === "compra" ? "Compra" : "Pago")}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 11, color: COLORS.textMuted }}>
                  <span style={MONO}>{fmtFecha(m.fecha, true)}</span>
                  {m.forma_pago && <span>· {m.forma_pago}</span>}
                  {doc && <span style={{ color: COLORS.accent }}>· para {doc.cliente_nombre}{doc.auto_label ? ` (${doc.auto_label})` : ""}</span>}
                </div>
                {m.tipo === "pago" && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                    {m.comprobante ? (
                      <>
                        <button onClick={() => verComprobante(m.comprobante)} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, padding: "3px 8px", borderRadius: 5, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.accent, cursor: "pointer" }}>
                          <ImagenIcon size={12} /> Ver captura
                        </button>
                        <button onClick={() => quitarComprobante(m)} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 5, border: "none", background: "transparent", color: COLORS.textMuted, cursor: "pointer" }}>
                          Quitar
                        </button>
                      </>
                    ) : (
                      <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "3px 8px", borderRadius: 5, border: `1px dashed ${COLORS.border}`, color: COLORS.textMuted, cursor: "pointer" }}>
                        <Paperclip size={12} /> {subiendoId === m.id ? "Subiendo..." : "Adjuntar captura"}
                        <input type="file" accept="image/*,application/pdf" style={{ display: "none" }} disabled={subiendoId === m.id} onChange={(e) => { adjuntar(m, e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                    )}
                  </div>
                )}
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 13, whiteSpace: "nowrap", color: m.tipo === "compra" ? COLORS.expense : COLORS.income, ...MONO }}>
                  {m.tipo === "compra" ? "+" : "−"}
                  {fmt(m.monto)}
                </div>
                <div style={{ fontSize: 10, color: COLORS.textMuted, whiteSpace: "nowrap" }}>saldo {fmt(m.saldoLuego)}</div>
              </div>
              {borrandoId === m.id ? (
                <div style={{ display: "flex", gap: 4 }}>
                  <button onClick={() => borrar(m.id)} style={{ fontSize: 11, padding: "4px 8px", borderRadius: 5, border: "none", background: COLORS.expense, color: "#fff", cursor: "pointer" }}>
                    Borrar
                  </button>
                  <button onClick={() => setBorrandoId(null)} style={{ fontSize: 11, padding: "4px 8px", borderRadius: 5, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textMuted, cursor: "pointer" }}>
                    No
                  </button>
                </div>
              ) : (
                <button onClick={() => setBorrandoId(m.id)} title="Borrar" style={{ background: "transparent", border: "none", color: COLORS.textMuted, cursor: "pointer", padding: 4 }}>
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ paddingTop: 12, borderTop: `1px solid ${COLORS.border}` }}>
        {borrandoProv ? (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 13, color: COLORS.expense }}>
            <span>¿Borrar este proveedor con toda su cuenta? Los pagos también se borran de Ingresos y egresos.</span>
            <button onClick={borrarProveedor} style={{ padding: "6px 12px", borderRadius: 6, border: "none", background: COLORS.expense, color: "#fff", cursor: "pointer" }}>
              Sí, borrar
            </button>
            <button onClick={() => setBorrandoProv(false)} style={{ padding: "6px 12px", borderRadius: 6, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textMuted, cursor: "pointer" }}>
              No
            </button>
          </div>
        ) : (
          <button onClick={() => setBorrandoProv(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 6, border: `1px solid ${COLORS.expense}`, background: "transparent", color: COLORS.expense, fontSize: 13, cursor: "pointer" }}>
            <Trash2 size={14} /> Borrar proveedor
          </button>
        )}
      </div>
    </div>
  );
}
