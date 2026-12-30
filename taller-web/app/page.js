"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Wrench, Hourglass, Wallet, TrendingUp, TrendingDown, CalendarClock, Banknote, Smartphone, Phone, ChevronRight, MessageCircle } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { COLORS, HEAD, MONO, fmt, hoyLocal, nombreAuto } from "../lib/theme";
import { traerCaja } from "../lib/caja";
import { traerTurnosProximos, fechaLinda, linkWhatsApp, mensajeTurno, DIAS_AVISO } from "../lib/turnos";
import Shell from "../components/Shell";

const card = { background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, boxShadow: "0 2px 10px rgba(0,0,0,0.2)" };

function Numero({ icon: Icon, label, value, color, href, ancho = 115 }) {
  const contenido = (
    <div
      style={{
        flex: 1,
        minWidth: ancho,
        padding: "14px 16px",
        borderRadius: 12,
        cursor: href ? "pointer" : "default",
        background: `linear-gradient(135deg, ${color}22 0%, ${COLORS.panel} 70%)`,
        border: `1px solid ${color}55`,
        boxShadow: "0 2px 10px rgba(0,0,0,0.25)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontSize: 13, color: COLORS.textMuted, ...HEAD }}>{label}</span>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 30, height: 30, borderRadius: 8, background: `${color}26` }}>
          <Icon size={16} color={color} />
        </span>
      </div>
      <div style={{ fontSize: "clamp(20px, 6vw, 28px)", fontWeight: 600, color, whiteSpace: "nowrap", ...MONO }}>{value}</div>
    </div>
  );
  return href ? (
    <Link href={href} style={{ flex: 1, minWidth: ancho, display: "flex" }}>
      {contenido}
    </Link>
  ) : (
    contenido
  );
}

function ListaAutos({ titulo, autos, color, vacio }) {
  return (
    <div style={{ flex: 1, minWidth: 260 }}>
      <div style={{ fontSize: 14, color, marginBottom: 8, ...HEAD }}>
        {titulo} ({autos.length})
      </div>
      <div style={{ ...card, overflow: "hidden" }}>
        {autos.length === 0 ? (
          <div style={{ padding: 14, fontSize: 13, color: COLORS.textMuted }}>{vacio}</div>
        ) : (
          autos.map((a, i) => (
            <div key={a.id} style={{ padding: "10px 14px", borderTop: i ? `1px solid ${COLORS.border}` : "none" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14, color: COLORS.text }}>
                <span>
                  {nombreAuto(a)}
                </span>
                <span style={{ color, fontSize: 12, ...MONO }}>{a.placa}</span>
              </div>
              <div style={{ display: "flex", gap: 10, fontSize: 12, color: COLORS.textMuted }}>
                <span>{a.clientes?.nombre || "Sin cliente"}</span>
                {a.clientes?.telefono && (
                  <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
                    <Phone size={11} /> {a.clientes.telefono}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// Recordatorio: turnos de hoy y de los próximos días.
function TurnosProximos({ turnos, hoy }) {
  const faltan = turnos.filter((t) => !t.llegado).length;
  return (
    <div style={{ ...card, overflow: "hidden", marginBottom: 24, borderColor: faltan ? `${COLORS.accent}88` : COLORS.border }}>
      <Link href="/turnos" style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", fontSize: 14, color: faltan ? COLORS.accent : COLORS.textMuted, background: faltan ? COLORS.accentDim : "transparent", ...HEAD }}>
        <CalendarClock size={16} />
        <span style={{ flex: 1 }}>{turnos.length ? `Turnos de hoy y los próximos ${DIAS_AVISO} días (${turnos.length})` : `No hay turnos para hoy ni los próximos ${DIAS_AVISO} días`}</span>
        <ChevronRight size={16} />
      </Link>
      {turnos.map((t) => {
        const wa = !t.llegado && linkWhatsApp(t.telefono, mensajeTurno(t, hoy));
        return (
          <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: `1px solid ${COLORS.border}` }}>
            <div style={{ width: 92, flexShrink: 0 }}>
              <div style={{ fontSize: 12, color: t.fecha === hoy ? COLORS.accent : COLORS.steel, ...HEAD }}>{fechaLinda(t.fecha, hoy)}</div>
              <div style={{ fontSize: 13, color: COLORS.text, ...MONO }}>{String(t.hora || "").slice(0, 5)}</div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, color: COLORS.text }}>
                {t.cliente_nombre}
                {t.llegado && <span style={{ color: COLORS.income }}> · llegó</span>}
              </div>
              <div style={{ fontSize: 12, color: COLORS.textMuted }}>{[t.auto_label, t.servicio].filter(Boolean).join(" · ")}</div>
            </div>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" aria-label={`Recordarle el turno a ${t.cliente_nombre} por WhatsApp`} style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0, fontSize: 12, padding: "8px 10px", borderRadius: 6, border: "1px solid #25D366", color: "#25D366" }}>
                <MessageCircle size={14} /> Avisarle
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function Dashboard() {
  const [autos, setAutos] = useState([]);
  const [movs, setMovs] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [caja, setCaja] = useState(null);
  const [cargando, setCargando] = useState(true);
  const hoy = hoyLocal();

  useEffect(() => {
    const cargar = async () => {
      setCargando(true);
      const [a, m, t] = await Promise.all([
        supabase.from("autos").select("*, clientes(nombre, telefono)").in("estado", ["En taller", "En espera"]).order("created_at", { ascending: false }),
        supabase.from("movimientos").select("*").eq("fecha", hoy),
        traerTurnosProximos().catch(() => null),
      ]);
      setAutos(a.data || []);
      setMovs(m.data || []);
      setTurnos(t);
      setCargando(false);
    };
    cargar();
    traerCaja().then(setCaja).catch(() => {});
  }, [hoy]);

  const enTaller = autos.filter((a) => a.estado === "En taller");
  const enEspera = autos.filter((a) => a.estado === "En espera");
  const ingresos = movs.filter((m) => m.tipo === "ingreso").reduce((s, m) => s + Number(m.monto), 0);
  const egresos = movs.filter((m) => m.tipo === "egreso").reduce((s, m) => s + Number(m.monto), 0);
  const balance = ingresos - egresos;
  const [y, mo, d] = hoy.split("-").map(Number);
  const fechaLarga = new Date(y, mo - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const h = new Date().getHours();
  const saludo = h < 12 ? "Buen día" : h < 20 ? "Buenas tardes" : "Buenas noches";

  return (
    <Shell title="Panel general">
      {cargando ? (
        <div style={{ color: COLORS.textMuted, fontSize: 14 }}>Cargando datos...</div>
      ) : (
        <>
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 22, color: COLORS.text, ...HEAD }}>{saludo}</div>
            <div style={{ fontSize: 13, color: COLORS.textMuted }}>{fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1)}</div>
          </div>

          {turnos ? <TurnosProximos turnos={turnos} hoy={hoy} /> : <div style={{ fontSize: 13, color: COLORS.expense, marginBottom: 24 }}>No se pudieron cargar los turnos. Actualizá la página.</div>}

          <div style={{ fontSize: 12, letterSpacing: 1, color: COLORS.textMuted, marginBottom: 8, textTransform: "uppercase", ...HEAD }}>Autos</div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 12 }}>
            <Numero icon={Wrench} label="Autos en taller" value={enTaller.length} color={COLORS.accent} href="/autos" />
            <Numero icon={Hourglass} label="Autos en espera" value={enEspera.length} color={COLORS.steel} href="/autos" />
          </div>

          <div style={{ fontSize: 12, letterSpacing: 1, color: COLORS.textMuted, margin: "12px 0 8px", textTransform: "uppercase", ...HEAD }}>Plata de hoy</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
            <Numero icon={TrendingUp} label="Ingresó hoy" ancho={220} value={fmt(ingresos)} color={COLORS.income} href="/movimientos" />
            <Numero icon={TrendingDown} label="Gastado hoy" ancho={220} value={fmt(egresos)} color={COLORS.expense} href="/movimientos" />
            <Numero icon={Wallet} label="Resultado del día" ancho={220} value={fmt(balance)} color={balance >= 0 ? COLORS.income : COLORS.expense} />
          </div>

          {caja && (
            <>
              <div style={{ fontSize: 12, letterSpacing: 1, color: COLORS.textMuted, margin: "0 0 8px", textTransform: "uppercase", ...HEAD }}>Plata que hay ahora</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 24 }}>
                <Numero icon={Banknote} label="Efectivo en caja" ancho={220} value={caja.efectivo.base ? fmt(caja.efectivo.saldo) : "Sin cargar"} color={caja.efectivo.saldo < 0 ? COLORS.expense : COLORS.income} href="/caja" />
                <Numero icon={Smartphone} label="Mercado Pago" ancho={220} value={caja.cuenta.base ? fmt(caja.cuenta.saldo) : "Sin cargar"} color={caja.cuenta.saldo < 0 ? COLORS.expense : COLORS.steel} href="/caja" />
              </div>
            </>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginBottom: 24 }}>
            <ListaAutos titulo="En el taller ahora" autos={enTaller} color={COLORS.accent} vacio="No hay autos en el taller." />
            <ListaAutos titulo="En espera" autos={enEspera} color={COLORS.steel} vacio="No hay autos en espera." />
          </div>

          <Link href="/movimientos" style={{ display: "inline-flex", alignItems: "center", gap: 4, marginTop: 16, fontSize: 13, color: COLORS.textMuted }}>
            Ver ingresos y egresos del mes <ChevronRight size={14} />
          </Link>
        </>
      )}
    </Shell>
  );
}
