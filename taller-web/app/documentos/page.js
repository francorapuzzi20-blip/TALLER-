"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, FileText, Trash2, Printer, ArrowLeft, ArrowRightLeft, Check, Pencil, X } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, fmt, hoyLocal, nombreAuto, FORMAS_PAGO, parseMonto } from "../../lib/theme";
import Shell from "../../components/Shell";
import SelectorFecha from "../../components/SelectorFecha";
import Buscador, { opcionesClienteAuto } from "../../components/Buscador";
import Alfredo from "../../components/Alfredo";

import { totalDoc, montoPagado, esAceptado, saldo, estadoDoc } from "../../lib/docs";

function fmtFecha(f) {
  if (!f) return "";
  const [y, m, d] = f.split("-");
  return `${d}/${m}/${y}`;
}

// Fecha completa y con sentido (evita años a medio escribir, como 0002).
const fechaValida = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || "") && f >= "1990-01-01" && f <= "2100-12-31";

function estadoPago(doc) {
  const total = totalDoc(doc);
  const pagado = montoPagado(doc);
  if (pagado <= 0) return "no_pagado";
  if (pagado >= total) return "pagado";
  return "parcial";
}

function PagoPill({ doc }) {
  const c = estadoDoc(doc);
  return (
        <span style={{ fontSize: 11, padding: "4px 8px", borderRadius: 5, background: c.bg, color: c.fg, ...HEAD }}>
      {c.label}
    </span>
  );
}

const inputStyle = {
  background: COLORS.panelAlt,
  border: `1px solid ${COLORS.border}`,
  color: COLORS.text,
  borderRadius: 6,
  padding: "8px 12px",
  fontSize: 14,
  outline: "none",
};

export default function DocumentosPage() {
  const [documentos, setDocumentos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [autos, setAutos] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [vista, setVista] = useState("lista");
  const [filtro, setFiltro] = useState("todos");
  const [docAbierto, setDocAbierto] = useState(null);
  const [busqueda, setBusqueda] = useState("");

  const cargar = async () => {
    setCargando(true);
    const { data: docsData } = await supabase
      .from("documentos")
      .select("*, documento_items(*), pagos(*)")
      .order("fecha", { ascending: false });
    const { data: clientesData } = await supabase.from("clientes").select("id, nombre, telefono").order("nombre");
    const { data: autosData } = await supabase.from("autos").select("id, placa, marca, modelo, motor, valvulas, anio, cliente_id, chasis").order("placa");
    const { data: provData } = await supabase.from("proveedores").select("id, nombre, proveedor_movs(tipo, monto)").order("nombre");
    // deuda = compras − pagos: lo que hoy se le debe a cada proveedor.
    setProveedores(
      (provData || []).map((p) => ({ id: p.id, nombre: p.nombre, deuda: (p.proveedor_movs || []).reduce((a, m) => a + (m.tipo === "compra" ? Number(m.monto) : -Number(m.monto)), 0) }))
    );
    setDocumentos(docsData || []);
    setClientes(clientesData || []);
    setAutos(autosData || []);
        setCargando(false);
  };

  useEffect(() => {
    cargar();
  }, []);

  const abrirDoc = (id) => {
    const fresh = documentos.find((d) => d.id === id);
    setDocAbierto(fresh);
  };

  const refrescarYReabrir = async (id) => {
    await cargar();
  };

  const deudores = documentos.filter((d) => saldo(d) > 0);
  const deudaTotal = deudores.reduce((a, d) => a + saldo(d), 0);
  const normal = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const q = normal(busqueda.trim());
  const qs = q.replace(/\s/g, "");
  const coincide = (d) => {
    if (!q) return true;
    const t = normal(`${d.cliente_nombre} ${d.auto_label} ${fmtFecha(d.fecha)} ${(d.documento_items || []).map((i) => i.descripcion).join(" ")}`);
    return t.includes(q) || t.replace(/\s/g, "").includes(qs);
  };
  const listaVisible = (filtro === "deudores" ? deudores : filtro === "sin_aceptar" ? documentos.filter((d) => !esAceptado(d)) : documentos).filter(coincide);

  if (vista === "nuevo") {
    return (
      <Shell title="Nuevo presupuesto">
        <NuevoDocumento
          clientes={clientes}
          autos={autos}
          onCancel={() => setVista("lista")}
          onGuardado={() => {
            setVista("lista");
            cargar();
          }}
        />
      </Shell>
    );
  }

  return (
    <Shell title="Presupuestos">
      <button
        onClick={() => setVista("nuevo")}
        style={{ display: "flex", alignItems: "center", gap: 6, background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "10px 16px", fontSize: 14, marginBottom: 16, ...HEAD }}
      >
        <Plus size={16} /> Nuevo presupuesto
      </button>
      <input
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar por cliente, patente, modelo, trabajo o fecha (ej: 20/12)"
        style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: 10 }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {[
          { id: "todos", label: `Todos (${documentos.length})` },
          { id: "sin_aceptar", label: `Sin aceptar (${documentos.filter((d) => !esAceptado(d)).length})` },
          { id: "deudores", label: `Deben (${deudores.length})` },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            style={{
              padding: "6px 12px",
              borderRadius: 6,
              fontSize: 12,
              background: filtro === f.id ? COLORS.accentDim : "transparent",
              color: filtro === f.id ? COLORS.accent : COLORS.textMuted,
              border: `1px solid ${filtro === f.id ? COLORS.accent : COLORS.border}`,
              ...HEAD,
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtro === "deudores" && (
        <div style={{ display: "flex", gap: 12, marginBottom: 16 }}>
          <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 16 }}>
            <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 6 }}>Total por cobrar</div>
            <div style={{ fontSize: 20, color: COLORS.expense, ...MONO }}>{fmt(deudaTotal)}</div>
          </div>
        </div>
      )}

      {cargando ? (
                <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {listaVisible.length === 0 && (
            <div style={{ padding: 24, textAlign: "center", color: COLORS.textMuted, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 14 }}>
              {q ? `Ningún presupuesto coincide con "${busqueda}"` : filtro === "deudores" ? "Nadie te debe nada" : "Todavía no hay presupuestos"}
            </div>
          )}
          {listaVisible.map((doc) => (
            <button
              key={doc.id}
              onClick={() => abrirDoc(doc.id)}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", borderRadius: 8, background: COLORS.panel, border: `1px solid ${COLORS.border}`, textAlign: "left" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <FileText size={16} color={esAceptado(doc) ? COLORS.income : COLORS.steel} />
                <div>
                  <div style={{ fontSize: 14, color: COLORS.text }}>
                    {doc.cliente_nombre} <span style={{ color: COLORS.textMuted }}>· {doc.auto_label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: COLORS.textMuted, ...MONO }}>
                    {fmtFecha(doc.fecha)}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                <span style={{ ...MONO, color: COLORS.text }}>{fmt(totalDoc(doc))}</span>
                <PagoPill doc={doc} />
              </div>
            </button>
          ))}
        </div>
      )}

            {docAbierto &&
        createPortal(
          <DocumentoPapel
            doc={documentos.find((d) => d.id === docAbierto.id) || docAbierto}
            proveedores={proveedores}
            onClose={() => setDocAbierto(null)}
            onCambio={refrescarYReabrir}
          />,
          document.body
        )}
    </Shell>
  );
}

function NuevoDocumento({ clientes, autos, onCancel, onGuardado }) {
  const tipo = "presupuesto";
  const [clienteId, setClienteId] = useState("");
  const [autoId, setAutoId] = useState("");
  const [fecha, setFecha] = useState(hoyLocal());
  const [items, setItems] = useState([]);
  const [guardando, setGuardando] = useState(false);

  const [itemTipo, setItemTipo] = useState("mano_obra");
  const [itemDesc, setItemDesc] = useState("");
  const [itemCant, setItemCant] = useState("1");
    const [itemPrecio, setItemPrecio] = useState("");

  const autosDelCliente = autos.filter((a) => a.cliente_id === clienteId);

  const addItem = () => {
    if (!itemDesc.trim() || !(Number(itemPrecio) > 0) || !(Number(itemCant || 1) > 0)) return;
    setItems([
      ...items,
      { id: Date.now(), tipo_item: itemTipo, descripcion: itemDesc, cantidad: Number(itemCant) || 1, precio_unitario: Number(itemPrecio) },
    ]);
    setItemDesc("");
    setItemPrecio("");
    setItemCant("1");
  };

  const removeItem = (id) => setItems(items.filter((i) => i.id !== id));
  const agregarDeAlfredo = (nuevos) =>
    setItems((prev) => [
      ...prev,
      ...nuevos.map((n, k) => ({ id: Date.now() + k, tipo_item: n.tipo_item, descripcion: n.descripcion, cantidad: n.cantidad, precio_unitario: n.precio_unitario })),
    ]);
  const autoSel = autos.find((a) => a.id === autoId);
  const autoTexto = autoSel ? `${nombreAuto(autoSel)}${autoSel.anio ? " " + autoSel.anio : ""}` : "";
  const total = items.reduce((a, it) => a + it.cantidad * it.precio_unitario, 0);

  const guardar = async () => {
    if (!clienteId || items.length === 0 || guardando) return;
    if (!fechaValida(fecha)) {
      alert("Revisá la fecha del trabajo.");
      return;
    }
    setGuardando(true);
    const cliente = clientes.find((c) => c.id === clienteId);
    const auto = autos.find((a) => a.id === autoId);

    const { data: doc, error } = await supabase
      .from("documentos")
      .insert({
        tipo,
        cliente_id: clienteId,
        auto_id: autoId || null,
        cliente_nombre: cliente?.nombre || "",
        auto_label: auto ? `${nombreAuto(auto)} · ${auto.placa}` : "",
        fecha,
        estado: "pendiente",
      })
      .select()
      .single();

    if (error || !doc) {
            alert("Error al guardar: " + error?.message);
      setGuardando(false);
      return;
    }

    const itemsPayload = items.map((it) => ({
      documento_id: doc.id,
      tipo_item: it.tipo_item,
      descripcion: it.descripcion,
      cantidad: it.cantidad,
      precio_unitario: it.precio_unitario,
    }));
    const { error: errItems } = await supabase.from("documento_items").insert(itemsPayload);

    setGuardando(false);
    if (errItems) {
      alert("Error al guardar los ítems: " + errItems.message);
    } else {
      onGuardado();
    }
  };

  return (
    <div>
      <button onClick={onCancel} style={{ display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "none", color: COLORS.textMuted, fontSize: 14, marginBottom: 16, padding: 0 }}>
        <ArrowLeft size={15} /> Volver
      </button>


      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 4 }}>Cliente o auto (escribí nombre, teléfono o patente)</div>
        <Buscador
          options={opcionesClienteAuto(clientes, autos, nombreAuto)}
          value={autoId ? `auto:${autoId}` : clienteId ? `cli:${clienteId}` : ""}
          onChange={(v) => {
            if (v.startsWith("auto:")) {
              const a = autos.find((x) => x.id === v.slice(5));
              setAutoId(a.id);
              setClienteId(a.cliente_id);
            } else if (v.startsWith("cli:")) {
              setClienteId(v.slice(4));
              setAutoId("");
            } else {
              setClienteId("");
              setAutoId("");
            }
          }}
          placeholder="Ej: Juan, 3415550101 o AC345"
        />
        {clienteId && !autoId && autosDelCliente.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            <span style={{ fontSize: 12, color: COLORS.textMuted, alignSelf: "center" }}>Sus autos:</span>
            {autosDelCliente.map((a) => (
              <button key={a.id} type="button" onClick={() => setAutoId(a.id)} style={{ fontSize: 12, padding: "4px 8px", borderRadius: 6, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.text, cursor: "pointer" }}>
                {nombreAuto(a)} · {a.placa}
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 4 }}>Fecha del trabajo (si es viejo, poné la fecha en que se hizo)</div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <input type="date" aria-label="Fecha del trabajo" value={fecha} onChange={(e) => setFecha(e.target.value)} style={{ ...inputStyle, colorScheme: "dark" }} />
          {fecha !== hoyLocal() && (
            <button type="button" onClick={() => setFecha(hoyLocal())} style={{ fontSize: 13, padding: "8px 12px", borderRadius: 6, border: `1px solid ${COLORS.border}`, background: "transparent", color: COLORS.textMuted, cursor: "pointer" }}>
              Volver a hoy
            </button>
          )}
        </div>
      </div>

      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 12, marginBottom: 16 }}>
        <div style={{ fontSize: 14, color: COLORS.text, marginBottom: 12, ...HEAD }}>Ítems del {tipo}</div>

        {items.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
            {items.map((it) => (
              <div key={it.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", borderRadius: 6, background: COLORS.panelAlt, fontSize: 14 }}>
                <div>
                  <div style={{ color: COLORS.text }}>{it.descripcion}</div>
                  <div style={{ fontSize: 11, color: COLORS.textMuted }}>
                    {it.tipo_item === "mano_obra" ? "Mano de obra" : "Repuesto"} · x{it.cantidad} · {fmt(it.precio_unitario)} c/u
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ ...MONO, color: COLORS.text }}>{fmt(it.cantidad * it.precio_unitario)}</span>
                  <button onClick={() => removeItem(it.id)} style={{ background: "transparent", border: "none", color: COLORS.expense }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <select value={itemTipo} onChange={(e) => setItemTipo(e.target.value)} style={inputStyle}>
            <option value="mano_obra">Mano de obra</option>
            <option value="repuesto">Repuesto</option>
          </select>
          <input value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} placeholder="Descripción" style={{ ...inputStyle, flex: 1, minWidth: 130 }} />
          <input value={itemCant} onChange={(e) => setItemCant(e.target.value)} placeholder="Cant." type="number" inputMode="decimal" style={{ ...inputStyle, width: 70 }} />
          <input value={itemPrecio} onChange={(e) => setItemPrecio(e.target.value)} placeholder="Precio unit." type="number" inputMode="decimal" style={{ ...inputStyle, width: 110 }} />
          <button onClick={addItem} style={{ display: "flex", alignItems: "center", background: COLORS.accent, color: "#1A1204", border: "none", borderRadius: 6, padding: "8px 12px" }}>
            <Plus size={15} />
          </button>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", padding: "0 4px", marginBottom: 16 }}>
        <span style={{ fontSize: 14, color: COLORS.textMuted }}>Total</span>
        <span style={{ fontSize: 18, color: COLORS.text, ...MONO }}>{fmt(total)}</span>
      </div>

      <button
        onClick={guardar}
        disabled={guardando}
        style={{ width: "100%", padding: "10px 16px", borderRadius: 6, background: COLORS.accent, color: "#1A1204", border: "none", fontSize: 14, ...HEAD }}
      >
        {guardando ? "Guardando..." : `Guardar ${tipo}`}
      </button>
      <Alfredo autoTexto={autoTexto} onAgregar={agregarDeAlfredo} />
    </div>
  );
}

function DocumentoPapel({ doc, proveedores, onClose, onCambio }) {
  const total = totalDoc(doc);
  const pagos = doc.pagos || [];
  const pagado = montoPagado(doc);
  const restante = Math.max(total - pagado, 0);

  // El navegador imprime el título de la página arriba de la hoja (y lo usa como nombre del PDF).
  useEffect(() => {
    const anterior = document.title;
    document.title = "Presupuesto";
    return () => {
      document.title = anterior;
    };
  }, []);

  const [nuevoMonto, setNuevoMonto] = useState("");
  // Sin fecha puesta de antemano: hay que elegir qué día se cobró.
  const [nuevaFecha, setNuevaFecha] = useState("");
  const [faltaFecha, setFaltaFecha] = useState(false);
  const elegirFechaPago = (f) => {
    setNuevaFecha(f);
    setFaltaFecha(false);
  };
  const [nuevaForma, setNuevaForma] = useState("Efectivo");
  // Quién recibió la plata: "" = el taller; si no, el proveedor al que el cliente le pagó directo.
  const [nuevoProv, setNuevoProv] = useState("");
  const provElegido = proveedores.find((p) => p.id === nuevoProv);
  const cambiarProvPago = async (p, provId) => {
    const { error } = await supabase.from("pagos").update({ proveedor_id: provId || null }).eq("id", p.id);
    if (error) alert("No se pudo cambiar quién recibió el pago: " + error.message);
    onCambio();
  };
  const [fechaEdit, setFechaEdit] = useState(null);
  const guardarFecha = async () => {
    if (!fechaValida(fechaEdit)) {
      alert("Revisá la fecha.");
      return;
    }
    const { error } = await supabase.from("documentos").update({ fecha: fechaEdit }).eq("id", doc.id);
    if (error) {
      alert("No se pudo cambiar la fecha: " + error.message);
      return;
    }
    setFechaEdit(null);
    onCambio();
  };
  const [convirtiendo, setConvirtiendo] = useState(false);
  const [gastos, setGastos] = useState([]);

  // Edición de los ítems de un presupuesto ya guardado.
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState([]);
  const [guardandoItems, setGuardandoItems] = useState(false);
  const [errorItems, setErrorItems] = useState("");
  const empezarEditarItems = () => {
    setErrorItems("");
    setBorrador((doc.documento_items || []).map((it) => ({ id: it.id, nuevo: false, tipo_item: it.tipo_item, descripcion: it.descripcion || "", cantidad: String(it.cantidad), precio: String(it.precio_unitario) })));
    setEditando(true);
  };
  const cambiarBorrador = (k, campo, valor) => setBorrador(borrador.map((b) => (b.id === k ? { ...b, [campo]: valor } : b)));
  const guardarItems = async () => {
    if (guardandoItems) return;
    const limpios = [];
    for (const b of borrador) {
      const cant = parseMonto(b.cantidad);
      const precio = parseMonto(b.precio);
      if (!b.descripcion.trim() || !(cant > 0) || !(precio > 0)) {
        setErrorItems("Revisá los ítems: cada uno necesita descripción, cantidad y precio mayores a cero.");
        return;
      }
      limpios.push({ ...b, cant, precio });
    }
    if (limpios.length === 0) {
      setErrorItems("El presupuesto tiene que tener al menos un ítem. Si querés eliminarlo, usá \"Borrar\".");
      return;
    }
    setGuardandoItems(true);
    setErrorItems("");
    try {
      const quedan = new Set(limpios.filter((b) => !b.nuevo).map((b) => b.id));
      for (const it of doc.documento_items || []) {
        if (!quedan.has(it.id)) {
          const { error } = await supabase.from("documento_items").delete().eq("id", it.id);
          if (error) throw error;
        }
      }
      for (const b of limpios.filter((x) => !x.nuevo)) {
        const { error } = await supabase.from("documento_items").update({ tipo_item: b.tipo_item, descripcion: b.descripcion.trim(), cantidad: b.cant, precio_unitario: b.precio }).eq("id", b.id);
        if (error) throw error;
      }
      const nuevos = limpios.filter((b) => b.nuevo).map((b) => ({ documento_id: doc.id, tipo_item: b.tipo_item, descripcion: b.descripcion.trim(), cantidad: b.cant, precio_unitario: b.precio }));
      if (nuevos.length) {
        const { error } = await supabase.from("documento_items").insert(nuevos);
        if (error) throw error;
      }
      setEditando(false);
      onCambio();
    } catch (e) {
      setErrorItems("No se pudo guardar: " + (e?.message || "error"));
      onCambio();
    }
    setGuardandoItems(false);
  };

  useEffect(() => {
    supabase
      .from("movimientos")
      .select("*")
      .eq("documento_id", doc.id)
      .eq("tipo", "egreso")
      .order("fecha")
      .then(async ({ data }) => {
        const { data: compras } = await supabase.from("proveedor_movs").select("*, proveedores(nombre)").eq("documento_id", doc.id).eq("tipo", "compra");
        setGastos([
          ...(data || []),
          ...(compras || []).map((c) => ({ id: c.id, concepto: `${c.concepto || "Compra"} (${c.proveedores?.nombre || "proveedor"})`, categoria: "Compra a proveedor", monto: c.monto })),
        ]);
      });
  }, [doc.id]);
  const costos = gastos.reduce((a, g) => a + Number(g.monto), 0);

  const ocupadoPago = useRef(false);
  const [avisoSobrepago, setAvisoSobrepago] = useState("");
  const agregarPago = async () => {
    if (ocupadoPago.current) return;
    const val = parseMonto(nuevoMonto);
    if (!val || val <= 0) return;
    if (!fechaValida(nuevaFecha)) {
      setFaltaFecha(true);
      return;
    }
    const falta = totalDoc(doc) - montoPagado(doc);
    if (val > falta + 0.5 && avisoSobrepago !== nuevoMonto) {
      setAvisoSobrepago(nuevoMonto);
      return;
    }
    ocupadoPago.current = true;
    const { error } = await supabase.from("pagos").insert({ documento_id: doc.id, fecha: nuevaFecha, monto: val, forma_pago: nuevaForma, proveedor_id: nuevoProv || null });
    ocupadoPago.current = false;
    if (!error) {
      setNuevoMonto("");
      setNuevaFecha("");
      setNuevoProv("");
      setAvisoSobrepago("");
      onCambio();
    } else {
      alert("Error al guardar el pago: " + error.message);
    }
  };

  const editarPago = async (id, monto) => {
    const val = parseMonto(monto);
    if (!(val > 0)) {
      onCambio();
      return;
    }
    const { error } = await supabase.from("pagos").update({ monto: val }).eq("id", id);
    if (!error) onCambio();
  };

  const editarFechaPago = async (p, f) => {
    if (f === p.fecha) return;
    if (!fechaValida(f)) {
      onCambio();
      return;
    }
    const { error } = await supabase.from("pagos").update({ fecha: f }).eq("id", p.id);
    if (error) alert("No se pudo cambiar la fecha del pago: " + error.message);
    onCambio();
  };

  const eliminarPago = async (id) => {
    const { error } = await supabase.from("pagos").delete().eq("id", id);
    if (!error) onCambio();
  };

  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const borrarDocumento = async () => {
    setBorrando(true);
    // Los ingresos automáticos de los pagos se borran solos con los pagos.
    await supabase.from("pagos").delete().eq("documento_id", doc.id);
    await supabase.from("documento_items").delete().eq("documento_id", doc.id);
    const { error } = await supabase.from("documentos").delete().eq("id", doc.id);
    setBorrando(false);
    if (error) {
      alert("Error al borrar: " + error.message);
      return;
    }
    onClose();
    onCambio();
  };

  const convertirAFactura = async () => {
    setConvirtiendo(true);
    const { error } = await supabase.from("documentos").update({ estado: "aceptado" }).eq("id", doc.id);
    setConvirtiendo(false);
    if (!error) onCambio();
    else alert("Error al convertir: " + error.message);
  };

  return (
    <div className="print-portal" style={{ position: "fixed", inset: 0, zIndex: 10, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: 12, overflowY: "auto", background: "rgba(0,0,0,0.6)" }}>
      <div className="print-area" style={{ width: "100%", maxWidth: 480, borderRadius: 8, overflow: "hidden", background: "#F4F1EA" }}>
        <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 20px", borderBottom: "1px solid #D8D3C4" }}>
          <div style={{ fontSize: 14, color: "#2C2C2A", ...HEAD }}>Presupuesto</div>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: "#5F5E5A", fontSize: 14 }}>
            Cerrar
          </button>
        </div>

        <div style={{ padding: "16px 20px" }}>
          <div style={{ fontSize: 18, color: "#2C2C2A", marginBottom: 4, ...HEAD }}>Taller Camejo</div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 12, color: "#5F5E5A", marginBottom: 16 }}>
            <span style={MONO}>{fmtFecha(doc.fecha)}</span>
            {fechaEdit === null ? (
              <button className="no-print" onClick={() => setFechaEdit(doc.fecha)} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, padding: "5px 8px", borderRadius: 6, border: "1px solid #D8D3C4", background: "transparent", color: "#2C2C2A" }}>
                <Pencil size={12} /> Cambiar fecha
              </button>
            ) : (
              <span className="no-print" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                <input type="date" aria-label="Nueva fecha del presupuesto" value={fechaEdit} onChange={(e) => setFechaEdit(e.target.value)} style={{ padding: "6px 8px", borderRadius: 6, fontSize: 13, background: "#fff", border: "1px solid #D8D3C4", color: "#2C2C2A" }} />
                <button onClick={guardarFecha} style={{ fontSize: 12, padding: "7px 10px", borderRadius: 6, border: "none", background: COLORS.accent, color: "#1A1204" }}>Guardar fecha</button>
                <button onClick={() => setFechaEdit(null)} style={{ fontSize: 12, padding: "7px 10px", borderRadius: 6, border: "1px solid #D8D3C4", background: "transparent", color: "#5F5E5A" }}>Cancelar</button>
              </span>
            )}
          </div>

          <div style={{ fontSize: 14, color: "#2C2C2A", marginBottom: 16 }}>
            <div>
              <span style={{ color: "#8B8A80" }}>Cliente: </span>
              {doc.cliente_nombre}
            </div>
            <div>
              <span style={{ color: "#8B8A80" }}>Auto: </span>
              {doc.auto_label || "—"}
            </div>
          </div>

          {editando ? (
            <div className="no-print" style={{ borderTop: "1px solid #D8D3C4", borderBottom: "1px solid #D8D3C4", padding: "10px 0", marginBottom: 8 }}>
              {borrador.map((b) => (
                <div key={b.id} style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10, paddingBottom: 10, borderBottom: "1px dashed #D8D3C4" }}>
                  <select value={b.tipo_item} onChange={(e) => cambiarBorrador(b.id, "tipo_item", e.target.value)} style={{ padding: "8px 6px", borderRadius: 6, fontSize: 13, background: "#fff", border: "1px solid #D8D3C4", color: "#2C2C2A" }}>
                    <option value="mano_obra">Mano de obra</option>
                    <option value="repuesto">Repuesto</option>
                  </select>
                  <input value={b.descripcion} onChange={(e) => cambiarBorrador(b.id, "descripcion", e.target.value)} placeholder="Descripción" style={{ flex: 1, minWidth: 140, padding: "8px 10px", borderRadius: 6, fontSize: 14, background: "#fff", border: "1px solid #D8D3C4", color: "#2C2C2A" }} />
                  <input value={b.cantidad} onChange={(e) => cambiarBorrador(b.id, "cantidad", e.target.value)} inputMode="decimal" placeholder="Cant." aria-label="Cantidad" style={{ width: 70, padding: "8px 10px", borderRadius: 6, fontSize: 14, background: "#fff", border: "1px solid #D8D3C4", color: "#2C2C2A" }} />
                  <input value={b.precio} onChange={(e) => cambiarBorrador(b.id, "precio", e.target.value)} inputMode="decimal" placeholder="Precio unit." aria-label="Precio unitario" style={{ width: 110, padding: "8px 10px", borderRadius: 6, fontSize: 14, background: "#fff", border: "1px solid #D8D3C4", color: "#2C2C2A" }} />
                  <button onClick={() => setBorrador(borrador.filter((x) => x.id !== b.id))} title="Quitar ítem" style={{ background: "transparent", border: "none", color: "#A32D2D", padding: 8 }}>
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <button onClick={() => setBorrador([...borrador, { id: "n" + Date.now() + borrador.length, nuevo: true, tipo_item: "mano_obra", descripcion: "", cantidad: "1", precio: "" }])} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, padding: "8px 12px", borderRadius: 6, border: "1px solid #D8D3C4", background: "transparent", color: "#2C2C2A" }}>
                <Plus size={14} /> Agregar ítem
              </button>
              {errorItems && <div style={{ fontSize: 12, color: "#A32D2D", marginTop: 8 }}>{errorItems}</div>}
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button onClick={guardarItems} disabled={guardandoItems} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, padding: "9px 14px", borderRadius: 6, border: "none", background: COLORS.accent, color: "#1A1204" }}>
                  <Check size={15} /> {guardandoItems ? "Guardando..." : "Guardar cambios"}
                </button>
                <button onClick={() => setEditando(false)} disabled={guardandoItems} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, padding: "9px 14px", borderRadius: 6, border: "1px solid #D8D3C4", background: "transparent", color: "#5F5E5A" }}>
                  <X size={15} /> Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div style={{ borderTop: "1px solid #D8D3C4", borderBottom: "1px solid #D8D3C4", padding: "8px 0", marginBottom: 8 }}>
              {(doc.documento_items || []).map((it) => (
                <div key={it.id} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 14, color: "#2C2C2A" }}>
                  <div>
                    <div>{it.descripcion}</div>
                    <div style={{ fontSize: 12, color: "#8B8A80" }}>
                      {it.tipo_item === "mano_obra" ? "Mano de obra" : "Repuesto"} · x{it.cantidad}
                    </div>
                  </div>
                  <div style={{ ...MONO }}>{fmt(it.cantidad * it.precio_unitario)}</div>
                </div>
              ))}
              <button className="no-print" onClick={empezarEditarItems} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, padding: "8px 12px", marginTop: 6, borderRadius: 6, border: "1px solid #D8D3C4", background: "transparent", color: "#2C2C2A" }}>
                <Pencil size={13} /> Editar ítems
              </button>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, padding: "8px 0", marginBottom: 4, color: "#2C2C2A", ...HEAD }}>
            <span>Total</span>
            <span style={{ ...MONO }}>{fmt(total)}</span>
          </div>

          {esAceptado(doc) ? (
            <div className="no-print" style={{ borderRadius: 6, padding: 12, marginBottom: 4, background: "#E9E4D6" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 14, color: "#2C2C2A", ...HEAD }}>Pagos recibidos</span>
                <PagoPill doc={doc} />
              </div>

              {pagos.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
                  {pagos.map((p) => (
                    <div key={p.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                      <input key={"f" + p.fecha} type="date" aria-label="Fecha del pago" defaultValue={p.fecha} onBlur={(e) => editarFechaPago(p, e.target.value)} style={{ padding: "6px 4px", borderRadius: 6, fontSize: 12, background: "#F4F1EA", border: "1px solid #D8D3C4", color: "#2C2C2A" }} />
                      <input
                        key={p.monto}
                        defaultValue={Number(p.monto).toLocaleString("es-AR")}
                        onBlur={(e) => editarPago(p.id, e.target.value)}
                        inputMode="decimal"
                        style={{ flex: 1, minWidth: 80, width: 80, padding: "6px 8px", borderRadius: 6, fontSize: 14, background: "#F4F1EA", border: "1px solid #D8D3C4", color: "#2C2C2A" }}
                      />
                      <select
                        value={p.forma_pago || ""}
                        onChange={async (e) => {
                          await supabase.from("pagos").update({ forma_pago: e.target.value || null }).eq("id", p.id);
                          onCambio();
                        }}
                        style={{ padding: "6px 4px", borderRadius: 6, fontSize: 12, maxWidth: 110, background: "#F4F1EA", border: "1px solid #D8D3C4", color: "#2C2C2A" }}
                      >
                        <option value="">Forma de pago</option>
                        {FORMAS_PAGO.map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                      <button className="no-print" onClick={() => eliminarPago(p.id)} style={{ background: "transparent", border: "none", color: COLORS.expense }}>
                        <Trash2 size={14} />
                      </button>
                      {(proveedores.length > 0 || p.proveedor_id) && (
                        <label style={{ flexBasis: "100%", display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#5F5E5A", marginBottom: 6 }}>
                          Lo recibió
                          <select aria-label="Quién recibió este pago" value={p.proveedor_id || ""} onChange={(e) => cambiarProvPago(p, e.target.value)} style={{ flex: 1, minWidth: 0, padding: "6px 4px", borderRadius: 6, fontSize: 12, background: p.proveedor_id ? "#F6DFC4" : "#F4F1EA", border: "1px solid #D8D3C4", color: "#2C2C2A" }}>
                            <option value="">El taller</option>
                            {proveedores.map((x) => (
                              <option key={x.id} value={x.id}>Proveedor: {x.nombre}</option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#5F5E5A", marginBottom: 8 }}>
                <span>Total pagado: {fmt(pagado)}</span>
                <span>Restante: {fmt(restante)}</span>
              </div>

              <div style={{ borderTop: "1px solid #D8D3C4", paddingTop: 10, marginBottom: 8 }}>
                <div style={{ fontSize: 12, color: "#5F5E5A", marginBottom: 6 }}>Cargar un pago: ¿qué día te pagó?</div>
                <SelectorFecha valor={nuevaFecha} onChange={elegirFechaPago} fechaTrabajo={doc.fecha} claro />
              </div>
              {proveedores.length > 0 && (
                <div style={{ marginBottom: 8 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, color: "#5F5E5A" }}>
                    ¿Quién recibió la plata?
                    <select value={nuevoProv} onChange={(e) => setNuevoProv(e.target.value)} style={{ padding: "8px 6px", borderRadius: 6, fontSize: 13, background: nuevoProv ? "#F6DFC4" : "#F4F1EA", border: "1px solid #D8D3C4", color: "#2C2C2A" }}>
                      <option value="">El taller</option>
                      {proveedores.map((x) => (
                        <option key={x.id} value={x.id}>Proveedor: {x.nombre}</option>
                      ))}
                    </select>
                  </label>
                  {provElegido && (
                    <div style={{ marginTop: 6, fontSize: 12, color: "#5F5E5A" }}>
                      {provElegido.deuda > 0 ? `Hoy le debés ${fmt(provElegido.deuda)} a ${provElegido.nombre}.` : `Hoy no le debés nada a ${provElegido.nombre}: el pago va a quedar a tu favor.`} Este pago le baja la deuda al cliente y también la tuya con el proveedor.
                      {provElegido.deuda > 0 && parseMonto(nuevoMonto) > provElegido.deuda && <span style={{ color: "#A33B2E" }}> Ojo: es más de lo que le debés, la diferencia queda a tu favor.</span>}
                    </div>
                  )}
                </div>
              )}
              <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <input
                  value={nuevoMonto}
                  onChange={(e) => setNuevoMonto(e.target.value)}
                  inputMode="decimal"
                  placeholder="Nuevo pago"
                  style={{ flex: 1, minWidth: 90, padding: "8px 10px", borderRadius: 6, fontSize: 14, background: "#F4F1EA", border: "1px solid #D8D3C4", color: "#2C2C2A" }}
                />
                <select value={nuevaForma} onChange={(e) => setNuevaForma(e.target.value)} style={{ padding: "8px 6px", borderRadius: 6, fontSize: 13, background: "#F4F1EA", border: "1px solid #D8D3C4", color: "#2C2C2A" }}>
                  {FORMAS_PAGO.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
                <button onClick={agregarPago} style={{ padding: "8px 12px", borderRadius: 6, background: "#2C2C2A", color: "#F4F1EA", border: "none" }}>
                  <Plus size={15} />
                </button>
              </div>
              {faltaFecha && <div style={{ marginTop: 6, fontSize: 12, color: "#A33B2E" }}>Falta elegir qué día te pagó.</div>}
              {avisoSobrepago && avisoSobrepago === nuevoMonto && (
                <div style={{ marginTop: 6, fontSize: 12, color: "#A33B2E" }}>
                  Ese pago es mayor a lo que falta cobrar ({fmt(Math.max(0, totalDoc(doc) - montoPagado(doc)))}). Si es correcto, tocá + de nuevo para confirmar.
                </div>
              )}
            </div>
          ) : (
            <div className="no-print" style={{ borderRadius: 6, padding: 12, marginBottom: 4, background: "#E9E4D6", fontSize: 12, color: "#5F5E5A" }}>
              <div style={{ marginBottom: 8 }}>Este presupuesto todavía no fue aceptado, así que no cuenta como deuda. Cuando el cliente lo apruebe, tocá el botón y vas a poder cargar los pagos.</div>
              <button onClick={convertirAFactura} disabled={convirtiendo} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 6, background: COLORS.accent, color: "#1A1204", border: "none", fontSize: 13, ...HEAD }}>
                <Check size={14} /> {convirtiendo ? "Guardando..." : "El cliente aceptó el presupuesto"}
              </button>
            </div>
          )}

          <div className="no-print" style={{ borderRadius: 6, padding: 12, marginTop: 8, background: "#E9E4D6", fontSize: 13, color: "#2C2C2A" }}>
            <div style={{ fontSize: 14, marginBottom: 6, ...HEAD }}>Gastos de este trabajo (solo para vos, no se imprime)</div>
            {gastos.length === 0 ? (
              <div style={{ fontSize: 12, color: "#5F5E5A" }}>
                No hay gastos vinculados. En Ingresos y egresos, al cargar un gasto (por ejemplo un repuesto), elegí este trabajo en "Gasto de un trabajo".
              </div>
            ) : (
              gastos.map((g) => (
                <div key={g.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "3px 0" }}>
                  <span>
                    {g.concepto} <span style={{ color: "#8B8A80" }}>· {g.categoria || "Gasto"}</span>
                  </span>
                  <span style={MONO}>{fmt(g.monto)}</span>
                </div>
              ))
            )}
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #D8D3C4", marginTop: 6, paddingTop: 6, fontSize: 12 }}>
              <span>Total del trabajo: {fmt(total)}</span>
              <span>Costos: {fmt(costos)}</span>
              <span style={{ fontWeight: 600, color: total - costos >= 0 ? "#2F7A45" : "#A33A2E" }}>Ganancia: {fmt(total - costos)}</span>
            </div>
          </div>
          <div className="no-print" style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <button
              onClick={() => window.print()}
              style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 16px", borderRadius: 6, background: "#2C2C2A", color: "#F4F1EA", border: "none", fontSize: 14, ...HEAD }}
            >
              <Printer size={15} /> Imprimir / Guardar PDF
            </button>
            {false && (
              <button
                onClick={convertirAFactura}
                disabled={convirtiendo}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "10px 16px", borderRadius: 6, background: COLORS.accent, color: "#1A1204", border: "none", fontSize: 14, ...HEAD }}
              >
                <ArrowRightLeft size={15} /> {convirtiendo ? "Convirtiendo..." : "Convertir a factura"}
              </button>
            )}
          </div>
          <div className="no-print" style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #D8D3C4" }}>
            {confirmarBorrado ? (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 13, color: "#A33A2E" }}>
                <span>
                  ¿Borrar este presupuesto?{(doc.pagos || []).length > 0 ? " También se borran sus pagos y los ingresos que generaron (y lo descontado a proveedores, si el cliente les pagó directo)." : ""} No se puede deshacer.
                </span>
                <button onClick={borrarDocumento} disabled={borrando} style={{ padding: "8px 12px", borderRadius: 6, background: "#A33A2E", color: "#fff", border: "none", fontSize: 13 }}>
                  {borrando ? "Borrando..." : "Sí, borrar"}
                </button>
                <button onClick={() => setConfirmarBorrado(false)} style={{ padding: "8px 12px", borderRadius: 6, background: "transparent", color: "#5F5E5A", border: "1px solid #D8D3C4", fontSize: 13 }}>
                  No
                </button>
              </div>
            ) : (
              <button onClick={() => setConfirmarBorrado(true)} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 6, background: "transparent", color: "#A33A2E", border: "1px solid #A33A2E", fontSize: 13 }}>
                <Trash2 size={14} /> Borrar presupuesto
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
