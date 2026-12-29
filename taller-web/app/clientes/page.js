"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, Phone, Search, ChevronRight, ArrowLeft, Car, FileText, CalendarClock, Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, fmt, hoyLocal, nombreAuto } from "../../lib/theme";
import { totalDoc, montoPagado, esAceptado, saldo, estadoDoc } from "../../lib/docs";
import Shell from "../../components/Shell";

export default function ClientesPage() {
  const [clientes, setClientes] = useState([]);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [cargando, setCargando] = useState(true);
  const [clienteAbierto, setClienteAbierto] = useState(null);
  const [autosTodos, setAutosTodos] = useState([]);
  const [busqueda, setBusqueda] = useState("");

  const cargar = async () => {
    setCargando(true);
    const { data, error } = await supabase.from("clientes").select("*").order("created_at", { ascending: false });
    if (!error) setClientes(data || []);
    const { data: autosData } = await supabase.from("autos").select("cliente_id, placa, marca, modelo, motor, valvulas, chasis");
    setAutosTodos(autosData || []);
    setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, []);

  const ocupado = useRef(false);
  const [aviso, setAviso] = useState("");
  const [duplicado, setDuplicado] = useState(false);
  const normN = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  const digs = (t) => String(t || "").replace(/\D/g, "");
  const agregar = async () => {
    if (ocupado.current) return;
    if (!nombre.trim()) {
      setAviso("Escribí el nombre del cliente.");
      return;
    }
    const igual = clientes.find((c) => normN(c.nombre) === normN(nombre) || (digs(telefono).length >= 6 && digs(c.telefono) === digs(telefono)));
    if (igual && !duplicado) {
      setDuplicado(true);
      setAviso(`Ya hay un cliente parecido: ${igual.nombre}${igual.telefono ? " (" + igual.telefono + ")" : ""}. Si es otra persona, tocá "Agregar igual".`);
      return;
    }
    ocupado.current = true;
    const { error } = await supabase.from("clientes").insert({ nombre: nombre.trim(), telefono: telefono.trim() });
    ocupado.current = false;
    if (!error) {
      setNombre("");
      setTelefono("");
      setAviso("");
      setDuplicado(false);
      cargar();
    } else {
      alert("Error al guardar: " + error.message);
    }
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

  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const soloDigitos = (t) => String(t || "").replace(/\D/g, "");
  const sinEspacios = (t) => norm(t).replace(/[\s-]/g, "");
  const q = busqueda.trim();
  const clientesFiltrados = !q
    ? clientes
    : clientes.filter((c) => {
        const autosC = autosTodos.filter((a) => a.cliente_id === c.id);
        if (norm(c.nombre).includes(norm(q))) return true;
        const dq = soloDigitos(q);
        if (dq.length >= 3 && soloDigitos(c.telefono).includes(dq)) return true;
        const pq = sinEspacios(q);
        return autosC.some((a) => sinEspacios(a.placa).includes(pq) || norm(nombreAuto(a)).includes(norm(q)) || (pq.length >= 4 && sinEspacios(a.chasis).includes(pq)));
      });
  const patentesDe = (c) => autosTodos.filter((a) => a.cliente_id === c.id && a.placa).map((a) => a.placa);

  if (clienteAbierto) {
    return (
      <Shell title={clienteAbierto.nombre}>
        <FichaCliente cliente={clienteAbierto} onVolver={() => setClienteAbierto(null)} onBorrado={() => { setClienteAbierto(null); cargar(); }} />
      </Shell>
    );
  }

  return (
    <Shell title="Clientes">
      <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>Agregar cliente nuevo</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
        <input value={nombre} onChange={(e) => { setNombre(e.target.value); setAviso(""); setDuplicado(false); }} placeholder="Nombre" style={{ ...inputStyle, flex: 1, minWidth: 140 }} />
        <input value={telefono} onChange={(e) => { setTelefono(e.target.value); setAviso(""); setDuplicado(false); }} placeholder="Teléfono" type="tel" inputMode="tel" style={{ ...inputStyle, flex: 1, minWidth: 140 }} />
        <button
          onClick={agregar}
          style={{ display: "flex", alignItems: "center", gap: 6, background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "8px 14px", fontSize: 14, ...HEAD }}
        >
          <Plus size={15} /> {duplicado ? "Agregar igual" : "Agregar"}
        </button>
      </div>
      {aviso && <div style={{ marginTop: -12, marginBottom: 16, fontSize: 12, color: COLORS.expense }}>{aviso}</div>}

      <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>Buscar cliente</div>
      <div style={{ position: "relative", marginBottom: 12 }}>
        <Search size={15} color={COLORS.textMuted} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }} />
        <input
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, teléfono o patente"
          style={{ ...inputStyle, width: "100%", paddingLeft: 34, boxSizing: "border-box" }}
        />
      </div>
      {q && !cargando && (
        <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 8 }}>
          {clientesFiltrados.length} resultado{clientesFiltrados.length === 1 ? "" : "s"}
        </div>
      )}

      {cargando ? (
        <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>
      ) : (
        <div style={{ borderRadius: 8, overflow: "hidden", border: `1px solid ${COLORS.border}` }}>
          {clientes.length > 0 && clientesFiltrados.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, background: COLORS.panel, fontSize: 14 }}>
              No se encontró ningún cliente con "{q}"
            </div>
          )}
          {clientes.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, background: COLORS.panel, fontSize: 14 }}>
              Todavía no hay clientes
            </div>
          )}
          {clientesFiltrados.map((c) => (
            <button
              key={c.id}
              onClick={() => setClienteAbierto(c)}
              style={{ width: "100%", textAlign: "left", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "12px 16px", background: COLORS.panel, border: "none", borderTop: `1px solid ${COLORS.border}` }}
            >
              <div>
                <div style={{ fontSize: 14, color: COLORS.text }}>{c.nombre}</div>
                {patentesDe(c).length > 0 && (
                  <div style={{ fontSize: 11, color: COLORS.textMuted, ...MONO }}>{patentesDe(c).join(" · ")}</div>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {c.telefono && (
                  <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: COLORS.textMuted }}>
                    <Phone size={12} /> {c.telefono}
                  </span>
                )}
                <ChevronRight size={16} color={COLORS.textMuted} />
              </div>
            </button>
          ))}
        </div>
      )}
    </Shell>
  );
}

function fmtFecha(f) {
  if (!f) return "";
  const [y, m, d] = String(f).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function estadoLabel(doc) {
  const e = estadoDoc(doc);
  return { label: e.label, color: e.fg };
}

function Seccion({ icon: Icon, titulo, children }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, color: COLORS.textMuted, marginBottom: 8, ...HEAD }}>
        <Icon size={15} /> {titulo}
      </div>
      {children}
    </div>
  );
}

function Vacio({ texto }) {
  return <div style={{ padding: 16, borderRadius: 8, background: COLORS.panel, border: `1px solid ${COLORS.border}`, color: COLORS.textMuted, fontSize: 13 }}>{texto}</div>;
}

function FichaCliente({ cliente, onVolver, onBorrado }) {
  const [autos, setAutos] = useState([]);
  const [docs, setDocs] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState(null);
  const [confirmando, setConfirmando] = useState(false);
  const [errorBorrar, setErrorBorrar] = useState("");

  useEffect(() => {
    const cargar = async () => {
      setCargando(true);
      const [a, d, t] = await Promise.all([
        supabase.from("autos").select("*").eq("cliente_id", cliente.id),
        supabase.from("documentos").select("*, documento_items(*), pagos(*)").eq("cliente_id", cliente.id).order("fecha", { ascending: false }),
        supabase.from("turnos").select("*").eq("cliente_id", cliente.id).order("fecha", { ascending: false }).order("hora", { ascending: false }),
      ]);
      setAutos(a.data || []);
      setDocs(d.data || []);
      setTurnos(t.data || []);
      setCargando(false);
    };
    cargar();
  }, [cliente.id]);

  const hoyStr = hoyLocal();
  const visitas = turnos.filter((t) => t.llegado);
  const proximos = turnos.filter((t) => !t.llegado && t.fecha >= hoyStr).reverse();
  const ultimaVisita = visitas[0]?.fecha || null;
  const aceptados = docs.filter((d) => esAceptado(d));
  const totalFacturado = aceptados.reduce((a, d) => a + totalDoc(d), 0);
  const deuda = docs.reduce((a, d) => a + saldo(d), 0);

  const card = { background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 8 };

  const borrarCliente = async () => {
    setErrorBorrar("");
    if (docs.length > 0) {
      setConfirmando(false);
      setErrorBorrar(`No se puede borrar: tiene ${docs.length} presupuesto${docs.length === 1 ? "" : "s"}. Borrá primero los presupuestos (en la sección Presupuestos) para no perder los cobros.`);
      return;
    }
    // Sus autos y turnos quedan guardados, pero sin dueño.
    await supabase.from("autos").update({ cliente_id: null }).eq("cliente_id", cliente.id);
    await supabase.from("turnos").update({ cliente_id: null }).eq("cliente_id", cliente.id);
    const { error } = await supabase.from("clientes").delete().eq("id", cliente.id);
    if (error) {
      setConfirmando(false);
      setErrorBorrar("No se pudo borrar: " + error.message);
      return;
    }
    onBorrado();
  };

  return (
    <div>
      <button onClick={onVolver} style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "none", color: COLORS.textMuted, fontSize: 14, marginBottom: 16, cursor: "pointer", padding: 0 }}>
        <ArrowLeft size={15} /> Volver a clientes
      </button>

      <div style={{ ...card, padding: 16, marginBottom: 20 }}>
        <div style={{ fontSize: 18, color: COLORS.text, marginBottom: 4, ...HEAD }}>{cliente.nombre}</div>
        {cliente.telefono && (
          <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: COLORS.textMuted, marginBottom: 12 }}>
            <Phone size={13} /> {cliente.telefono}
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: 13 }}>
          <div>
            <div style={{ color: COLORS.textMuted }}>Trabajos</div>
            <div style={{ color: COLORS.text, fontSize: 16, ...MONO }}>{docs.length}</div>
          </div>
          <div>
            <div style={{ color: COLORS.textMuted }}>Total en trabajos</div>
            <div style={{ color: COLORS.income, fontSize: 16, ...MONO }}>{fmt(totalFacturado)}</div>
          </div>
          <div>
            <div style={{ color: COLORS.textMuted }}>Última visita</div>
            <div style={{ color: COLORS.text, fontSize: 16, ...MONO }}>{ultimaVisita ? hace(ultimaVisita, hoyStr) : "—"}</div>
          </div>
          <div>
            <div style={{ color: COLORS.textMuted }}>Debe</div>
            <div style={{ color: deuda > 0 ? COLORS.expense : COLORS.text, fontSize: 16, ...MONO }}>{fmt(deuda)}</div>
          </div>
        </div>
      </div>

      {cargando ? (
        <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>
      ) : (
        <>
          <Seccion icon={FileText} titulo="Trabajos (presupuestos)">
            {docs.length === 0 ? (
              <Vacio texto="Todavía no hay trabajos cargados para este cliente." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {docs.map((d) => {
                  const est = estadoLabel(d);
                  const open = abierto === d.id;
                  return (
                    <div key={d.id} style={card}>
                      <button
                        onClick={() => setAbierto(open ? null : d.id)}
                        style={{ width: "100%", textAlign: "left", cursor: "pointer", background: "transparent", border: "none", padding: "12px 16px", display: "flex", justifyContent: "space-between", gap: 8 }}
                      >
                        <div>
                          <div style={{ fontSize: 14, color: COLORS.text }}>{"Presupuesto del " + fmtFecha(d.fecha)}</div>
                          <div style={{ fontSize: 12, color: COLORS.textMuted, ...MONO }}>
                            {d.auto_label || "Sin auto"} · {open ? "tocá para cerrar" : "tocá para ver el detalle"}
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 14, color: COLORS.text, ...MONO }}>{fmt(totalDoc(d))}</div>
                          <div style={{ fontSize: 12, color: est.color }}>{est.label}</div>
                        </div>
                      </button>
                      {open && (
                        <div style={{ padding: "0 16px 12px", borderTop: `1px solid ${COLORS.border}` }}>
                          {(d.documento_items || []).map((it) => (
                            <div key={it.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", fontSize: 13, color: COLORS.text }}>
                              <div>
                                <div>{it.descripcion}</div>
                                <div style={{ fontSize: 11, color: COLORS.textMuted }}>
                                  {it.tipo_item === "mano_obra" ? "Mano de obra" : "Repuesto"} · x{it.cantidad}
                                </div>
                              </div>
                              <div style={{ ...MONO }}>{fmt(it.cantidad * it.precio_unitario)}</div>
                            </div>
                          ))}
                          {esAceptado(d) && (
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: COLORS.textMuted, paddingTop: 6 }}>
                              <span>Pagado: {fmt(montoPagado(d))}</span>
                              <span>Debe: {fmt(Math.max(0, totalDoc(d) - montoPagado(d)))}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Seccion>

          <Seccion icon={Car} titulo="Autos">
            {autos.length === 0 ? (
              <Vacio texto="No tiene autos cargados." />
            ) : (
              <div style={{ ...card, overflow: "hidden" }}>
                {autos.map((a, i) => (
                  <div key={a.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 16px", borderTop: i ? `1px solid ${COLORS.border}` : "none", fontSize: 14, color: COLORS.text }}>
                    <span>
                      {nombreAuto(a)} <span style={{ color: COLORS.textMuted, ...MONO }}>· {a.placa}</span>{a.anio ? <span style={{ color: COLORS.textMuted }}> · {a.anio}</span> : null}{a.km != null ? <span style={{ color: COLORS.textMuted }}> · {Number(a.km).toLocaleString("es-AR")} km</span> : null}{a.chasis ? <span style={{ color: COLORS.textMuted, ...MONO }}> · Chasis {a.chasis}</span> : null}
                    </span>
                    {a.estado && <span style={{ fontSize: 12, color: a.estado === "En taller" ? COLORS.accent : COLORS.textMuted }}>{a.estado}</span>}
                  </div>
                ))}
              </div>
            )}
          </Seccion>

          {proximos.length > 0 && (
            <Seccion icon={CalendarClock} titulo="Próximo turno">
              <div style={{ ...card, overflow: "hidden" }}>
                {proximos.map((t, i) => (
                  <div key={t.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "10px 16px", borderTop: i ? `1px solid ${COLORS.border}` : "none", fontSize: 13, color: COLORS.text }}>
                    <span>{t.servicio || "Turno"}{t.auto_label ? ` · ${t.auto_label}` : ""}</span>
                    <span style={{ color: COLORS.accent, ...MONO }}>
                      {fmtFecha(t.fecha)} {t.hora ? String(t.hora).slice(0, 5) : ""}
                    </span>
                  </div>
                ))}
              </div>
            </Seccion>
          )}

          <Seccion icon={CalendarClock} titulo="Visitas al taller (turnos a los que vino)">
            {visitas.length === 0 ? (
              <Vacio texto="Todavía no hay visitas registradas. Se registran cuando tocás &quot;Llegó&quot; en un turno." />
            ) : (
              <div style={{ ...card, overflow: "hidden" }}>
                {visitas.map((t, i) => (
                  <div key={t.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "10px 16px", borderTop: i ? `1px solid ${COLORS.border}` : "none", fontSize: 13, color: COLORS.text }}>
                    <span>
                      {t.servicio || "Turno"}
                      {t.auto_label ? <span style={{ color: COLORS.textMuted }}> · {t.auto_label}</span> : null}
                    </span>
                    <span style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <span style={{ color: COLORS.text, ...MONO }}>{fmtFecha(t.fecha)}</span>
                      <span style={{ display: "block", fontSize: 11, color: COLORS.textMuted }}>{hace(t.fecha, hoyStr)}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Seccion>
          <div className="no-print" style={{ marginTop: 8, paddingTop: 16, borderTop: `1px solid ${COLORS.border}` }}>
            {errorBorrar && <div style={{ fontSize: 12, color: COLORS.expense, marginBottom: 8 }}>{errorBorrar}</div>}
            {confirmando ? (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 13, color: COLORS.expense }}>¿Seguro? Sus autos y turnos quedan sin dueño.</span>
                <button onClick={borrarCliente} style={{ fontSize: 13, padding: "8px 14px", borderRadius: 6, border: "none", background: COLORS.expense, color: "#fff", cursor: "pointer" }}>Sí, borrar</button>
                <button onClick={() => setConfirmando(false)} style={{ fontSize: 13, padding: "8px 14px", borderRadius: 6, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textMuted, cursor: "pointer" }}>No</button>
              </div>
            ) : (
              <button onClick={() => { setErrorBorrar(""); setConfirmando(true); }} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, padding: "8px 14px", borderRadius: 6, border: `1px solid ${COLORS.expense}`, background: "transparent", color: COLORS.expense, cursor: "pointer" }}>
                <Trash2 size={14} /> Borrar cliente
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// "hace 3 días", "hace 2 meses", etc.
function hace(fecha, hoy) {
  const a = new Date(fecha + "T00:00:00");
  const b = new Date(hoy + "T00:00:00");
  const dias = Math.round((b - a) / 86400000);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 30) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return meses === 1 ? "hace 1 mes" : `hace ${meses} meses`;
  const anios = Math.floor(meses / 12);
  return anios === 1 ? "hace 1 año" : `hace ${anios} años`;
}
