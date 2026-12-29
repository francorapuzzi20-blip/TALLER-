"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Check, X, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, ESTADOS_AUTO, estadoAuto, nombreAuto, modeloAuto } from "../../lib/theme";
import Shell from "../../components/Shell";
import Buscador from "../../components/Buscador";

const VACIO = { placa: "", modelo: "", motor: "", valvulas: "", anio: "", km: "", chasis: "" };

// Convierte lo que se escribe en el formulario en los datos que se guardan.
function datosAuto(f) {
  const num = (v) => {
    const n = String(v || "").replace(/\D/g, "");
    return n ? Number(n) : null;
  };
  return {
    placa: f.placa.trim().toUpperCase(),
    marca: "",
    modelo: f.modelo.trim(),
    motor: f.motor.trim().replace(/(\d),(\d)/g, "$1.$2") || null,
    // "16", "16v" o "16 válvulas" se guardan como "16V".
    valvulas: f.valvulas.trim().replace(/^(\d+)\s*(v|val|v[aá]lvulas?)?\.?$/i, "$1V") || null,
    anio: num(f.anio),
    km: num(f.km),
    chasis: f.chasis.trim().toUpperCase() || null,
  };
}

function Campo({ label, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: COLORS.textMuted }}>
      {label}
      {children}
    </label>
  );
}

export default function AutosPage() {
  const [autos, setAutos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [form, setForm] = useState(VACIO);
  const [clienteId, setClienteId] = useState("");
  const [estadoNuevo, setEstadoNuevo] = useState("En taller");
  const [filtro, setFiltro] = useState("Todos");
  const [cargando, setCargando] = useState(true);
  const [editandoId, setEditandoId] = useState(null);
  const [edit, setEdit] = useState(VACIO);
  const [borrandoId, setBorrandoId] = useState(null);

  const cargar = async () => {
    setCargando(true);
    const { data: autosData } = await supabase.from("autos").select("*, clientes(nombre)").order("created_at", { ascending: false });
    const { data: clientesData } = await supabase.from("clientes").select("id, nombre, telefono").order("nombre");
    setAutos(autosData || []);
    setClientes(clientesData || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ocupado = useRef(false);
  const [avisoPlaca, setAvisoPlaca] = useState("");
  const agregar = async () => {
    if (!form.placa.trim()) {
      alert("Poné al menos la placa del auto.");
      return;
    }
    if (ocupado.current) return;
    const placa = form.placa.trim().toUpperCase();
    const limpia = (t) => String(t || "").toUpperCase().replace(/[\s-]/g, "");
    if (autos.some((a) => limpia(a.placa) === limpia(placa)) && avisoPlaca !== placa) {
      setAvisoPlaca(placa);
      return;
    }
    ocupado.current = true;
    const { error } = await supabase.from("autos").insert({
      ...datosAuto(form),
      cliente_id: clienteId || null,
      estado: estadoNuevo,
    });
    ocupado.current = false;
    setAvisoPlaca("");
    if (!error) {
      setForm(VACIO);
      setClienteId("");
      setEstadoNuevo("En taller");
      cargar();
    } else {
      alert("Error al guardar: " + error.message);
    }
  };

  const cambiarEstado = async (auto, nuevoEstado) => {
    if (nuevoEstado === auto.estado) return;
    setAutos((prev) => prev.map((x) => (x.id === auto.id ? { ...x, estado: nuevoEstado } : x)));
    const { error } = await supabase.from("autos").update({ estado: nuevoEstado }).eq("id", auto.id);
    if (!error) cargar();
    else alert("Error al actualizar: " + error.message);
  };

  const empezarEdicion = (a) => {
    setEditandoId(a.id);
    setEdit({
      placa: a.placa || "",
      modelo: modeloAuto(a),
      motor: a.motor || "",
      valvulas: a.valvulas || "",
      anio: a.anio ? String(a.anio) : "",
      km: a.km != null ? String(a.km) : "",
      chasis: a.chasis || "",
    });
  };

  const guardarEdicion = async (id) => {
    if (!edit.placa.trim()) return;
    const { error } = await supabase.from("autos").update(datosAuto(edit)).eq("id", id);
    if (!error) {
      setEditandoId(null);
      cargar();
    } else alert("Error al guardar: " + error.message);
  };

  const borrarAuto = async (a) => {
    // Sus turnos y presupuestos quedan guardados, sin el auto asignado.
    await supabase.from("turnos").update({ auto_id: null }).eq("auto_id", a.id);
    await supabase.from("documentos").update({ auto_id: null }).eq("auto_id", a.id);
    const { error } = await supabase.from("autos").delete().eq("id", a.id);
    setBorrandoId(null);
    if (error) {
      alert("No se pudo borrar el auto: " + error.message);
      return;
    }
    cargar();
  };

  const inputStyle = {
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

  const grilla = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 };

  const camposAuto = (f, setF) => (
    <>
      <Campo label="Placa *">
        <input value={f.placa} onChange={(e) => setF({ ...f, placa: e.target.value })} placeholder="AB 123 CD" style={inputStyle} />
      </Campo>
      <Campo label="Modelo">
        <input value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} placeholder="Chevrolet Onix" style={inputStyle} />
      </Campo>
      <Campo label="Motor">
        <input value={f.motor} onChange={(e) => setF({ ...f, motor: e.target.value })} placeholder="1.8" style={inputStyle} />
      </Campo>
      <Campo label="Válvulas">
        <input value={f.valvulas} onChange={(e) => setF({ ...f, valvulas: e.target.value })} placeholder="16V" style={inputStyle} />
      </Campo>
      <Campo label="Año">
        <input value={f.anio} onChange={(e) => setF({ ...f, anio: e.target.value })} placeholder="2018" inputMode="numeric" style={inputStyle} />
      </Campo>
      <Campo label="Kilómetros">
        <input value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} placeholder="85000" inputMode="numeric" style={inputStyle} />
      </Campo>
      <Campo label="N° de chasis">
        <input value={f.chasis} onChange={(e) => setF({ ...f, chasis: e.target.value })} placeholder="Opcional" style={inputStyle} />
      </Campo>
    </>
  );

  const visibles = autos.filter((a) => filtro === "Todos" || (a.estado || "Entregado") === filtro);

  return (
    <Shell title="Autos">
      <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>Agregar auto</div>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 10, padding: 14, marginBottom: 20 }}>
        <div style={grilla}>
          <Campo label="Dueño (cliente)">
            <Buscador
              options={clientes.map((c) => ({ value: c.id, label: c.nombre, buscar: c.telefono || "" }))}
              value={clienteId}
              onChange={setClienteId}
              placeholder="Escribí el nombre"
            />
          </Campo>
          {camposAuto(form, setForm)}
          <Campo label="Estado">
            <select value={estadoNuevo} onChange={(e) => setEstadoNuevo(e.target.value)} style={inputStyle}>
              {ESTADOS_AUTO.map((e) => (
                <option key={e.value} value={e.value}>
                  {e.value}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11, color: COLORS.textMuted }}>* Solo la placa es obligatoria. Lo demás es opcional.</span>
          <button
            onClick={agregar}
            style={{ display: "flex", alignItems: "center", gap: 6, background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "9px 16px", fontSize: 14, cursor: "pointer", ...HEAD }}
          >
            <Plus size={15} /> {avisoPlaca && avisoPlaca === form.placa.trim().toUpperCase() ? "Agregar igual" : "Agregar auto"}
          </button>
        </div>
        {avisoPlaca && avisoPlaca === form.placa.trim().toUpperCase() && (
          <div style={{ marginTop: 8, fontSize: 12, color: COLORS.expense }}>Ya hay un auto con la placa {avisoPlaca}. Si es otro auto, tocá "Agregar igual".</div>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {["Todos", ...ESTADOS_AUTO.map((e) => e.value)].map((f) => {
          const n = f === "Todos" ? autos.length : autos.filter((a) => (a.estado || "Entregado") === f).length;
          const activo = filtro === f;
          return (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              style={{ fontSize: 13, padding: "6px 12px", borderRadius: 6, cursor: "pointer", border: `1px solid ${activo ? COLORS.accent : COLORS.border}`, background: activo ? COLORS.accentDim : "transparent", color: activo ? COLORS.accent : COLORS.textMuted, ...HEAD }}
            >
              {f} ({n})
            </button>
          );
        })}
      </div>

      {cargando ? (
        <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>
      ) : (
        <div style={{ borderRadius: 8, overflow: "hidden", border: `1px solid ${COLORS.border}` }}>
          {visibles.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, background: COLORS.panel, fontSize: 14 }}>
              {autos.length === 0 ? "Todavía no hay autos registrados" : "No hay autos con este estado"}
            </div>
          )}
          {visibles.map((a, i) => (
            <div key={a.id} style={{ padding: "12px 16px", background: COLORS.panel, borderTop: i ? `1px solid ${COLORS.border}` : "none" }}>
              {editandoId === a.id ? (
                <div>
                  <div style={grilla}>{camposAuto(edit, setEdit)}</div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button onClick={() => guardarEdicion(a.id)} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, padding: "7px 12px", borderRadius: 6, border: "none", background: COLORS.accent, color: "#1A1204", cursor: "pointer" }}>
                      <Check size={14} /> Guardar
                    </button>
                    <button onClick={() => setEditandoId(null)} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, padding: "7px 12px", borderRadius: 6, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textMuted, cursor: "pointer" }}>
                      <X size={14} /> Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 160px" }}>
                    <div style={{ fontSize: 14, color: COLORS.text }}>
                      {nombreAuto(a)} {a.anio ? <span style={{ color: COLORS.textMuted }}>· {a.anio}</span> : null}
                    </div>
                    <div style={{ fontSize: 12, color: COLORS.textMuted }}>{a.clientes?.nombre || "Sin dueño asignado"}</div>
                    {(a.km != null || a.chasis) && (
                      <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2, ...MONO }}>
                        {a.km != null ? `${Number(a.km).toLocaleString("es-AR")} km` : ""}
                        {a.km != null && a.chasis ? " · " : ""}
                        {a.chasis ? `Chasis ${a.chasis}` : ""}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                    <div style={{ ...MONO, color: COLORS.accent, fontSize: 13, whiteSpace: "nowrap" }}>{a.placa}</div>
                    <select
                      value={a.estado || "Entregado"}
                      onChange={(e) => cambiarEstado(a, e.target.value)}
                      style={{
                        ...MONO,
                        fontSize: 12,
                        padding: "6px 8px",
                        borderRadius: 6,
                        cursor: "pointer",
                        outline: "none",
                        border: `1px solid ${estadoAuto(a.estado).color}`,
                        background: estadoAuto(a.estado).bg === "transparent" ? COLORS.panel : estadoAuto(a.estado).bg,
                        color: estadoAuto(a.estado).color,
                      }}
                    >
                      {ESTADOS_AUTO.map((e) => (
                        <option key={e.value} value={e.value}>
                          {e.value}
                        </option>
                      ))}
                    </select>
                    <button onClick={() => empezarEdicion(a)} title="Editar" style={{ background: "transparent", border: "none", color: COLORS.textMuted, padding: 8, cursor: "pointer" }}>
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => setBorrandoId(a.id)} title="Borrar" style={{ background: "transparent", border: "none", color: COLORS.expense, padding: 8, cursor: "pointer" }}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )}
              {editandoId !== a.id && borrandoId === a.id && (
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 10 }}>
                  <span style={{ fontSize: 13, color: COLORS.expense }}>¿Seguro que querés borrar este auto?</span>
                  <button onClick={() => borrarAuto(a)} style={{ fontSize: 13, padding: "8px 14px", borderRadius: 6, border: "none", background: COLORS.expense, color: "#fff", cursor: "pointer" }}>Sí, borrar</button>
                  <button onClick={() => setBorrandoId(null)} style={{ fontSize: 13, padding: "8px 14px", borderRadius: 6, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textMuted, cursor: "pointer" }}>No</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
