"use client";
import { useEffect, useState } from "react";
import { Plus, Clock, Phone, Trash2, Pencil, Check, X, MessageCircle, Car, UserPlus } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, hoyLocal, nombreAuto } from "../../lib/theme";
import Shell from "../../components/Shell";
import Buscador, { opcionesClienteAuto } from "../../components/Buscador";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function sumarDias(fecha, n) {
  const [y, m, d] = fecha.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  const p = (x) => String(x).padStart(2, "0");
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

function fechaLinda(fecha, hoy) {
  if (fecha === hoy) return "Hoy";
  if (fecha === sumarDias(hoy, 1)) return "Mañana";
  const [y, m, d] = fecha.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const p = (x) => String(x).padStart(2, "0");
  return `${DIAS[dt.getDay()]} ${p(d)}/${p(m)}${y !== Number(hoy.slice(0, 4)) ? "/" + y : ""}`;
}

// Arma el link de WhatsApp a partir de un teléfono argentino.
function linkWhatsApp(tel, texto) {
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

export default function TurnosPage() {
  const hoy = hoyLocal();
  const [turnos, setTurnos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [autos, setAutos] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [fecha, setFecha] = useState(hoy);
  const [hora, setHora] = useState("");
  const [clienteId, setClienteId] = useState("");
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [autoId, setAutoId] = useState("");
  const [servicio, setServicio] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [editandoId, setEditandoId] = useState(null);
  const [edit, setEdit] = useState({ fecha: "", hora: "", servicio: "" });
  const [borrandoId, setBorrandoId] = useState(null);

  const cargar = async () => {
    setCargando(true);
    // Solo los turnos de hoy en adelante. Los pasados quedan guardados y se ven en la ficha del cliente.
    const { data: turnosData } = await supabase
      .from("turnos")
      .select("*")
      .gte("fecha", hoy)
      .order("fecha", { ascending: true })
      .order("hora", { ascending: true });
    const { data: clientesData } = await supabase.from("clientes").select("id, nombre, telefono").order("nombre");
    const { data: autosData } = await supabase.from("autos").select("id, placa, marca, modelo, motor, valvulas, cliente_id, estado").order("placa");
    setTurnos(turnosData || []);
    setClientes(clientesData || []);
    setAutos(autosData || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const esNuevo = clienteId === "__nuevo__";

  const onClienteChange = (id) => {
    setClienteId(id);
    setAutoId("");
    const c = clientes.find((c) => c.id === id);
    setTelefono(c?.telefono || "");
  };

  const autosDelCliente = autos.filter((a) => a.cliente_id === clienteId);

  const agregar = async () => {
    if (!fecha || !hora || !clienteId || guardando) return;
    if (esNuevo && !nuevoNombre.trim()) return;
    setGuardando(true);

    let cliente = clientes.find((c) => c.id === clienteId);
    if (esNuevo) {
      const { data, error } = await supabase.from("clientes").insert({ nombre: nuevoNombre.trim(), telefono }).select().single();
      if (error || !data) {
        alert("Error al crear el cliente: " + error?.message);
        setGuardando(false);
        return;
      }
      cliente = data;
    }

    const auto = autos.find((a) => a.id === autoId);
    const { error } = await supabase.from("turnos").insert({
      fecha,
      hora,
      cliente_id: cliente.id,
      cliente_nombre: cliente.nombre || "",
      telefono,
      auto_id: autoId || null,
      auto_label: auto ? `${nombreAuto(auto)} · ${auto.placa}` : "",
      servicio,
    });

    // Si el auto no está en el taller, queda "En espera" hasta que llegue.
    if (!error && auto && auto.estado !== "En taller") {
      await supabase.from("autos").update({ estado: "En espera" }).eq("id", auto.id);
    }

    setGuardando(false);
    if (!error) {
      setHora("");
      setServicio("");
      setNuevoNombre("");
      setClienteId("");
      setAutoId("");
      setTelefono("");
      cargar();
    } else {
      alert("Error al guardar: " + error.message);
    }
  };

  const marcarLlegada = async (t, llego) => {
    // Si llega antes del día del turno, la visita queda registrada con la fecha real (hoy).
    const cambios = { llegado: llego };
    if (llego && t.fecha > hoy) cambios.fecha = hoy;
    const { error } = await supabase.from("turnos").update(cambios).eq("id", t.id);
    if (error) {
      alert("Error al actualizar: " + error.message);
      return;
    }
    if (t.auto_id) {
      await supabase.from("autos").update({ estado: llego ? "En taller" : "En espera" }).eq("id", t.auto_id);
    }
    cargar();
  };

  const empezarEdicion = (t) => {
    setEditandoId(t.id);
    setEdit({ fecha: t.fecha, hora: String(t.hora || "").slice(0, 5), servicio: t.servicio || "" });
  };

  const guardarEdicion = async (id) => {
    if (!edit.fecha || !edit.hora) return;
    const { error } = await supabase.from("turnos").update({ fecha: edit.fecha, hora: edit.hora, servicio: edit.servicio }).eq("id", id);
    if (!error) {
      setEditandoId(null);
      cargar();
    } else alert("Error al guardar: " + error.message);
  };

  const borrar = async (t) => {
    const { error } = await supabase.from("turnos").delete().eq("id", t.id);
    setBorrandoId(null);
    if (error) {
      alert("Error al borrar: " + error.message);
      return;
    }
    // Si el auto estaba esperando por este turno, vuelve a "Entregado".
    if (t.auto_id && !t.llegado) {
      const auto = autos.find((a) => a.id === t.auto_id);
      if (auto?.estado === "En espera") await supabase.from("autos").update({ estado: "Entregado" }).eq("id", t.auto_id);
    }
    cargar();
  };

  const inputStyle = {
    background: COLORS.panelAlt,
    border: `1px solid ${COLORS.border}`,
    color: COLORS.text,
    borderRadius: 6,
    padding: "8px 12px",
    fontSize: 14,
    outline: "none",
  };

  const botonChico = (color, fondo) => ({
    display: "flex",
    alignItems: "center",
    gap: 4,
    fontSize: 12,
    padding: "6px 10px",
    borderRadius: 6,
    border: `1px solid ${color}`,
    background: fondo || "transparent",
    color,
    cursor: "pointer",
    textDecoration: "none",
    whiteSpace: "nowrap",
  });

  const porFecha = turnos.reduce((acc, t) => {
    acc[t.fecha] = acc[t.fecha] || [];
    acc[t.fecha].push(t);
    return acc;
  }, {});

  return (
    <Shell title="Turnos">
      <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>Agendar turno</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 12 }}>
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} style={{ ...inputStyle, colorScheme: "dark" }} />
        <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} style={{ ...inputStyle, colorScheme: "dark" }} />
        <Buscador
          options={opcionesClienteAuto(clientes, autos, nombreAuto)}
          fijas={[{ value: "__nuevo__", label: "+ Cliente nuevo" }]}
          value={esNuevo ? "__nuevo__" : autoId ? `auto:${autoId}` : clienteId ? `cli:${clienteId}` : ""}
          onChange={(v) => {
            if (v.startsWith("auto:")) {
              const a = autos.find((x) => x.id === v.slice(5));
              onClienteChange(a.cliente_id);
              setAutoId(a.id);
            } else if (v.startsWith("cli:")) onClienteChange(v.slice(4));
            else onClienteChange(v);
          }}
          placeholder="Cliente: nombre, teléfono o patente"
          style={{ flex: 2, minWidth: 200 }}
        />
        {esNuevo && (
          <input
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            placeholder="Nombre del cliente nuevo"
            style={{ ...inputStyle, flex: 1, minWidth: 160, borderColor: COLORS.accent }}
          />
        )}
        <input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Teléfono" type="tel" inputMode="tel" style={{ ...inputStyle, flex: 1, minWidth: 120 }} />
        {!esNuevo && clienteId && !autoId && autosDelCliente.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, width: "100%" }}>
            <span style={{ fontSize: 12, color: COLORS.textMuted, alignSelf: "center" }}>¿Con qué auto viene?</span>
            {autosDelCliente.map((a) => (
              <button key={a.id} type="button" onClick={() => setAutoId(a.id)} style={{ fontSize: 12, padding: "4px 8px", borderRadius: 6, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.text, cursor: "pointer" }}>
                {nombreAuto(a)} · {a.placa}
              </button>
            ))}
          </div>
        )}
        <input value={servicio} onChange={(e) => setServicio(e.target.value)} placeholder="Servicio" style={{ ...inputStyle, flex: 1, minWidth: 150 }} />
        <button
          onClick={agregar}
          disabled={guardando}
          style={{ display: "flex", alignItems: "center", gap: 6, background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "8px 14px", fontSize: 14, cursor: "pointer", ...HEAD }}
        >
          {esNuevo ? <UserPlus size={15} /> : <Plus size={15} />} {guardando ? "Guardando..." : "Agendar"}
        </button>
      </div>

      {cargando ? (
        <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>
      ) : Object.keys(porFecha).length === 0 ? (
        <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14 }}>
          No hay turnos de hoy en adelante
        </div>
      ) : (
        Object.entries(porFecha).map(([f, items]) => (
          <div key={f} style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13, color: f === hoy ? COLORS.accent : COLORS.steel, marginBottom: 8, ...HEAD }}>
              {fechaLinda(f, hoy)} <span style={{ color: COLORS.textMuted }}>({items.length})</span>
            </div>
            <div style={{ borderRadius: 8, overflow: "hidden", border: `1px solid ${COLORS.border}` }}>
              {items.map((t, i) => {
                const wa = linkWhatsApp(
                  t.telefono,
                  `Hola ${t.cliente_nombre || ""}! Te recordamos tu turno en el taller ${cuandoTexto(t.fecha, hoy)} a las ${String(t.hora || "").slice(0, 5)} hs${t.servicio ? " (" + t.servicio + ")" : ""}. ¡Te esperamos!`
                );
                return (
                  <div key={t.id} style={{ padding: "12px 16px", background: t.llegado ? COLORS.incomeDim : COLORS.panel, borderTop: i ? `1px solid ${COLORS.border}` : "none" }}>
                    {editandoId === t.id ? (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                        <input type="date" value={edit.fecha} onChange={(e) => setEdit({ ...edit, fecha: e.target.value })} style={{ ...inputStyle, colorScheme: "dark" }} />
                        <input type="time" value={edit.hora} onChange={(e) => setEdit({ ...edit, hora: e.target.value })} style={{ ...inputStyle, colorScheme: "dark" }} />
                        <input value={edit.servicio} onChange={(e) => setEdit({ ...edit, servicio: e.target.value })} placeholder="Servicio" style={{ ...inputStyle, flex: 1, minWidth: 130 }} />
                        <button onClick={() => guardarEdicion(t.id)} style={botonChico("#1A1204", COLORS.accent)}>
                          <Check size={14} /> Guardar
                        </button>
                        <button onClick={() => setEditandoId(null)} style={botonChico(COLORS.textMuted)}>
                          <X size={14} /> Cancelar
                        </button>
                      </div>
                    ) : (
                      <>
                        <div style={{ display: "flex", gap: 12 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 5, width: 64, flexShrink: 0, color: COLORS.accent, ...MONO }}>
                            <Clock size={13} /> {t.hora?.slice(0, 5)}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 14, color: COLORS.text }}>
                              {t.cliente_nombre} {t.auto_label && <span style={{ color: COLORS.textMuted }}>· {t.auto_label}</span>}
                            </div>
                            {t.servicio && <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 2 }}>{t.servicio}</div>}
                            {t.telefono && (
                              <div style={{ fontSize: 11, color: COLORS.steel, marginTop: 2, display: "flex", alignItems: "center", gap: 4, ...MONO }}>
                                <Phone size={10} /> {t.telefono}
                              </div>
                            )}
                          </div>
                        </div>

                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                          {t.llegado ? (
                            <button onClick={() => marcarLlegada(t, false)} title="Ya llegó. Tocá para deshacer" style={botonChico(COLORS.income, COLORS.incomeDim)}>
                              <Check size={13} /> Llegó
                            </button>
                          ) : (
                            <button onClick={() => marcarLlegada(t, true)} style={botonChico(COLORS.income)}>
                              <Car size={13} /> Llegó
                            </button>
                          )}
                          {wa && (
                            <a href={wa} target="_blank" rel="noreferrer" style={botonChico("#25D366")}>
                              <MessageCircle size={13} /> WhatsApp
                            </a>
                          )}
                          <button onClick={() => empezarEdicion(t)} title="Editar" style={botonChico(COLORS.textMuted)}>
                            <Pencil size={13} />
                          </button>
                          {borrandoId === t.id ? (
                            <>
                              <span style={{ fontSize: 12, color: COLORS.expense, alignSelf: "center" }}>¿Seguro?</span>
                              <button onClick={() => borrar(t)} style={botonChico("#fff", COLORS.expense)}>
                                Sí, borrar
                              </button>
                              <button onClick={() => setBorrandoId(null)} style={botonChico(COLORS.textMuted)}>
                                No
                              </button>
                            </>
                          ) : (
                            <button onClick={() => setBorrandoId(t.id)} title="Borrar" style={botonChico(COLORS.expense)}>
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}

      <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 8 }}>
        Acá solo se ven los turnos de hoy en adelante. Los que llegaron al taller quedan guardados en la ficha de cada cliente.
      </div>
    </Shell>
  );
}
