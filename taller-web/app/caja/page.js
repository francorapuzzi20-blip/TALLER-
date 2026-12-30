"use client";
import { useEffect, useRef, useState } from "react";
import { Banknote, Smartphone, ArrowLeftRight, Pencil, Check, Trash2, PiggyBank } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { COLORS, HEAD, MONO, fmt, hoyLocal, parseMonto, fmtFecha } from "../../lib/theme";
import { LUGARES, traerCaja } from "../../lib/caja";
import Shell from "../../components/Shell";
import SelectorFecha from "../../components/SelectorFecha";

const card = { background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12 };
const inputStyle = { background: COLORS.panelAlt, border: `1px solid ${COLORS.border}`, color: COLORS.text, borderRadius: 6, padding: "9px 10px", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box" };
const boton = (color, fondo) => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "9px 14px", borderRadius: 8, border: `1px solid ${color}`, background: fondo || "transparent", color, fontSize: 13, cursor: "pointer", ...HEAD });
const ICONO = { efectivo: Banknote, cuenta: Smartphone };
const COLOR = { efectivo: COLORS.income, cuenta: COLORS.steel };
const horaDe = (c) => new Date(c).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
const nombre = (id) => LUGARES.find((l) => l.id === id).label;

export default function CajaPage() {
  const [caja, setCaja] = useState(null);
  const [error, setError] = useState("");
  const [contando, setContando] = useState(null); // lugar al que se le está poniendo el saldo
  const [contado, setContado] = useState("");
  const [traspaso, setTraspaso] = useState(null); // { desde, monto, fecha }
  const [aviso, setAviso] = useState("");
  const [ver, setVer] = useState("efectivo");
  const [borrandoId, setBorrandoId] = useState(null);
  const ocupado = useRef(false);

  const cargar = async () => {
    try {
      setCaja(await traerCaja());
      setError("");
    } catch (e) {
      setError("No se pudo cargar la caja: " + (e.message || e));
    }
  };
  useEffect(() => {
    cargar();
  }, []);

  const guardar = async (fila) => {
    if (ocupado.current) return false;
    ocupado.current = true;
    const { error: err } = await supabase.from("caja_movs").insert(fila);
    ocupado.current = false;
    if (err) {
      setAviso("No se pudo guardar: " + err.message);
      return false;
    }
    setAviso("");
    await cargar();
    return true;
  };

  const guardarContado = async () => {
    const monto = parseMonto(contado);
    if (!(monto >= 0)) {
      setAviso("Poné cuánta plata hay (puede ser 0).");
      return;
    }
    if (await guardar({ tipo: "saldo", lugar: contando, monto, fecha: hoyLocal() })) {
      setContando(null);
      setContado("");
    }
  };

  const guardarTraspaso = async () => {
    const monto = parseMonto(traspaso.monto);
    if (!(monto > 0)) {
      setAviso("Poné cuánta plata pasaste.");
      return;
    }
    if (await guardar({ tipo: "traspaso", lugar: traspaso.desde, monto, fecha: traspaso.fecha })) setTraspaso(null);
  };

  const borrarTraspaso = async (id) => {
    const { error: err } = await supabase.from("caja_movs").delete().eq("id", id);
    setBorrandoId(null);
    if (err) setAviso("No se pudo borrar: " + err.message);
    else cargar();
  };

  if (!caja) return <Shell title="Caja">{error ? <div style={{ color: COLORS.expense, fontSize: 14 }}>{error}</div> : <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando...</div>}</Shell>;

  const listos = LUGARES.filter((l) => caja[l.id].base);
  const total = listos.reduce((a, l) => a + caja[l.id].saldo, 0);
  const actual = caja[ver];
  const montoContado = parseMonto(contado);
  const diferencia = contando && caja[contando].base && montoContado >= 0 ? montoContado - caja[contando].saldo : null;

  return (
    <Shell title="Caja">
      {error && <div style={{ color: COLORS.expense, fontSize: 13, marginBottom: 10 }}>{error}</div>}
      <div style={{ ...card, padding: "14px 16px", marginBottom: 12, background: `linear-gradient(135deg, ${COLORS.accent}22 0%, ${COLORS.panel} 70%)`, borderColor: `${COLORS.accent}55` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: COLORS.textMuted, ...HEAD }}>
          <PiggyBank size={15} /> Plata que hay ahora
        </div>
        <div style={{ fontSize: "clamp(24px, 7vw, 32px)", fontWeight: 600, color: total < 0 ? COLORS.expense : COLORS.accent, ...MONO }}>{listos.length ? fmt(total) : "—"}</div>
        {listos.length < LUGARES.length && (
          <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 4 }}>
            Falta decir cuánto hay en: {LUGARES.filter((l) => !caja[l.id].base).map((l) => l.label).join(" y ")}. Se hace una sola vez y después se actualiza solo.
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
        {LUGARES.map(({ id, label }) => {
          const { base, saldo } = caja[id];
          const Ico = ICONO[id];
          return (
            <div key={id} style={{ ...card, flex: 1, minWidth: 240, padding: 16, borderColor: `${COLOR[id]}55` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: COLORS.textMuted, marginBottom: 6, ...HEAD }}>
                <Ico size={16} color={COLOR[id]} /> {label}
              </div>
              <div style={{ fontSize: 24, fontWeight: 600, color: base && saldo < 0 ? COLORS.expense : COLOR[id], ...MONO }}>{base ? fmt(saldo) : "Sin cargar"}</div>
              {base && saldo < 0 && <div style={{ fontSize: 12, color: COLORS.expense, marginTop: 2 }}>Da negativo: falta cargar un ingreso o hay que corregir el saldo.</div>}
              {base && (
                <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 4 }}>
                  Contado el {fmtFecha(base.fecha)} a las {horaDe(base.created_at)}: {fmt(base.monto)}
                </div>
              )}
              {contando === id ? (
                <div style={{ marginTop: 12 }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: COLORS.textMuted }}>
                    {id === "efectivo" ? "¿Cuánto efectivo hay ahora en la caja?" : "¿Cuánta plata hay ahora en Mercado Pago?"}
                    <input value={contado} onChange={(e) => setContado(e.target.value)} placeholder="Ej: 250.000" inputMode="decimal" autoFocus style={inputStyle} />
                  </label>
                  {diferencia !== null && (
                    <div style={{ fontSize: 12, marginTop: 6, color: diferencia === 0 ? COLORS.income : COLORS.accent }}>
                      {diferencia === 0 ? "Coincide justo con lo que dice la página." : diferencia > 0 ? `Hay ${fmt(diferencia)} más de lo que dice la página.` : `Faltan ${fmt(-diferencia)} respecto de lo que dice la página.`}
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 6 }}>Poné lo que hay ahora, contando todo lo de hoy que ya cargaste. Desde acá se suma y resta solo.</div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button onClick={guardarContado} style={boton("#1A1204", COLORS.accent)}>
                      <Check size={14} /> Guardar
                    </button>
                    <button onClick={() => { setContando(null); setAviso(""); }} style={boton(COLORS.textMuted)}>
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setContando(id);
                    setContado("");
                    setTraspaso(null);
                    setAviso("");
                  }}
                  style={{ ...(base ? boton(COLORS.textMuted) : boton("#1A1204", COLORS.accent)), marginTop: 12 }}
                >
                  <Pencil size={13} /> {base ? "Corregir saldo" : "Cargar cuánto hay"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {traspaso ? (
        <div style={{ ...card, padding: 14, marginBottom: 20 }}>
          <div style={{ fontSize: 14, color: COLORS.text, marginBottom: 10, ...HEAD }}>Pasar plata (no cuenta como ingreso ni como gasto)</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            {LUGARES.map((l) => {
              const activo = traspaso.desde === l.id;
              return (
                <button key={l.id} onClick={() => setTraspaso({ ...traspaso, desde: l.id })} style={boton(activo ? COLORS.accent : COLORS.textMuted, activo ? `${COLORS.accent}22` : null)}>
                  {l.id === "efectivo" ? "De la caja a Mercado Pago" : "De Mercado Pago a la caja"}
                </button>
              );
            })}
          </div>
          <input value={traspaso.monto} onChange={(e) => setTraspaso({ ...traspaso, monto: e.target.value })} placeholder="Monto (ej: 50.000)" aria-label="Monto a pasar" inputMode="decimal" style={{ ...inputStyle, marginBottom: 10 }} />
          <SelectorFecha valor={traspaso.fecha} onChange={(fecha) => setTraspaso({ ...traspaso, fecha })} />
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button onClick={guardarTraspaso} style={boton("#1A1204", COLORS.accent)}>
              <Check size={14} /> Guardar
            </button>
            <button onClick={() => { setTraspaso(null); setAviso(""); }} style={boton(COLORS.textMuted)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        listos.length === LUGARES.length && (
          <button onClick={() => { setTraspaso({ desde: "efectivo", monto: "", fecha: hoyLocal() }); setContando(null); setAviso(""); }} style={{ ...boton(COLORS.accent), marginBottom: 20 }}>
            <ArrowLeftRight size={15} /> Pasar plata entre la caja y Mercado Pago
          </button>
        )
      )}
      {aviso && <div style={{ fontSize: 13, color: COLORS.expense, marginBottom: 14 }}>{aviso}</div>}

      {listos.length > 0 && (
        <>
          <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 8, ...HEAD }}>Qué entró y qué salió</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            {LUGARES.map((l) => (
              <button key={l.id} onClick={() => setVer(l.id)} style={boton(ver === l.id ? COLORS.accent : COLORS.textMuted, ver === l.id ? `${COLORS.accent}22` : null)}>
                {l.label}
              </button>
            ))}
          </div>
          {actual.sinForma > 0 && <div style={{ fontSize: 12, color: COLORS.accent, marginBottom: 8 }}>Hay {actual.sinForma} movimiento(s) sin forma de pago: no se suman hasta que les pongas una.</div>}
          <div style={{ ...card, overflow: "hidden" }}>
            {actual.detalle.length === 0 && <div style={{ padding: 20, textAlign: "center", fontSize: 13, color: COLORS.textMuted }}>{actual.base ? `Nada nuevo desde que contaste (${fmtFecha(actual.base.fecha, true)} a las ${horaDe(actual.base.created_at)}). Lo próximo que cargues va a aparecer acá.` : `Primero cargá cuánto hay en ${nombre(ver)}.`}</div>}
            {actual.detalle.map((l, i) => (
              <div key={l.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: i ? `1px solid ${COLORS.border}` : "none" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, color: COLORS.text }}>{l.texto}</div>
                  <div style={{ fontSize: 11, color: COLORS.textMuted, ...MONO }}>{fmtFecha(l.fecha, true)}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 13, whiteSpace: "nowrap", color: l.monto >= 0 ? COLORS.income : COLORS.expense, ...MONO }}>
                    {l.monto >= 0 ? "+" : "−"}
                    {fmt(Math.abs(l.monto))}
                  </div>
                  <div style={{ fontSize: 10, color: COLORS.textMuted, whiteSpace: "nowrap" }}>quedan {fmt(l.saldoLuego)}</div>
                </div>
                {l.traspaso &&
                  (borrandoId === l.id ? (
                    <div style={{ display: "flex", gap: 4 }}>
                      <button onClick={() => borrarTraspaso(l.id)} style={{ ...boton("#fff", COLORS.expense), padding: "4px 8px", fontSize: 11 }}>Borrar</button>
                      <button onClick={() => setBorrandoId(null)} style={{ ...boton(COLORS.textMuted), padding: "4px 8px", fontSize: 11 }}>No</button>
                    </div>
                  ) : (
                    <button onClick={() => setBorrandoId(l.id)} title="Borrar" aria-label="Borrar pase de plata" style={{ background: "transparent", border: "none", color: COLORS.textMuted, cursor: "pointer", padding: 4 }}>
                      <Trash2 size={14} />
                    </button>
                  ))}
              </div>
            ))}
          </div>
          {actual.anteriores.length > 0 && (
            <>
              <div style={{ fontSize: 13, color: COLORS.textMuted, margin: "16px 0 4px", ...HEAD }}>Antes de contar</div>
              <div style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 8 }}>Ya está incluido en lo que contaste: no vuelve a sumar ni a restar.</div>
              <div style={{ ...card, overflow: "hidden", opacity: 0.75 }}>
                {actual.anteriores.map((l, i) => (
                  <div key={l.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: i ? `1px solid ${COLORS.border}` : "none" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, color: COLORS.text }}>{l.texto}</div>
                      <div style={{ fontSize: 11, color: COLORS.textMuted, ...MONO }}>{fmtFecha(l.fecha, true)}</div>
                    </div>
                    <div style={{ fontSize: 13, whiteSpace: "nowrap", color: l.monto >= 0 ? COLORS.income : COLORS.expense, ...MONO }}>
                      {l.monto >= 0 ? "+" : "−"}
                      {fmt(Math.abs(l.monto))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </Shell>
  );
}
