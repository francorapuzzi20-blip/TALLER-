"use client";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, ESTADOS_AUTO, estadoAuto } from "../../lib/theme";
import Shell from "../../components/Shell";

export default function AutosPage() {
  const [autos, setAutos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [placa, setPlaca] = useState("");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [anio, setAnio] = useState("");
  const [clienteId, setClienteId] = useState("");
  const [estadoNuevo, setEstadoNuevo] = useState("En taller");
  const [filtro, setFiltro] = useState("Todos");
  const [cargando, setCargando] = useState(true);

  const cargar = async () => {
    setCargando(true);
    const { data: autosData } = await supabase
      .from("autos")
      .select("*, clientes(nombre)")
      .order("created_at", { ascending: false });
    const { data: clientesData } = await supabase.from("clientes").select("id, nombre").order("nombre");
    setAutos(autosData || []);
    setClientes(clientesData || []);
    if (clientesData && clientesData.length > 0 && !clienteId) setClienteId(clientesData[0].id);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const agregar = async () => {
    if (!placa.trim()) return;
    const { error } = await supabase.from("autos").insert({
      placa,
      marca,
      modelo,
      anio: anio ? Number(anio) : null,
      cliente_id: clienteId || null,
      estado: estadoNuevo,
    });
    if (!error) {
      setPlaca("");
      setMarca("");
      setModelo("");
      setAnio("");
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

  const inputStyle = {
    background: COLORS.panel,
    border: `1px solid ${COLORS.border}`,
    color: COLORS.text,
    borderRadius: 6,
    padding: "8px 12px",
    fontSize: 14,
    outline: "none",
  };

  return (
    <Shell title="Autos">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} style={{ ...inputStyle, flex: 1, minWidth: 140 }}>
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
        <input value={placa} onChange={(e) => setPlaca(e.target.value)} placeholder="Placa" style={{ ...inputStyle, width: 100 }} />
        <input value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Marca" style={{ ...inputStyle, flex: 1, minWidth: 100 }} />
        <input value={modelo} onChange={(e) => setModelo(e.target.value)} placeholder="Modelo" style={{ ...inputStyle, flex: 1, minWidth: 100 }} />
        <input value={anio} onChange={(e) => setAnio(e.target.value)} placeholder="Año" type="number" style={{ ...inputStyle, width: 80 }} />
        <select value={estadoNuevo} onChange={(e) => setEstadoNuevo(e.target.value)} style={{ ...inputStyle, width: 120 }}>
          {ESTADOS_AUTO.map((e) => (
            <option key={e.value} value={e.value}>
              {e.value}
            </option>
          ))}
        </select>
        <button
          onClick={agregar}
          style={{ display: "flex", alignItems: "center", gap: 6, background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "8px 14px", fontSize: 14, ...HEAD }}
        >
          <Plus size={15} /> Agregar
        </button>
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
          {autos.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, background: COLORS.panel, fontSize: 14 }}>
              Todavía no hay autos registrados
            </div>
          )}
          {autos.filter((a) => filtro === "Todos" || (a.estado || "Entregado") === filtro).map((a) => (
            <div
              key={a.id}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: COLORS.panel, borderTop: `1px solid ${COLORS.border}` }}
            >
              <div>
                <div style={{ fontSize: 14, color: COLORS.text }}>
                  {a.marca} {a.modelo} {a.anio ? <span style={{ color: COLORS.textMuted }}>· {a.anio}</span> : null}
                </div>
                <div style={{ fontSize: 12, color: COLORS.textMuted }}>{a.clientes?.nombre || "Sin dueño asignado"}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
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
              </div>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
