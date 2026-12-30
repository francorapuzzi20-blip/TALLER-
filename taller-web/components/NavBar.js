"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Users, Car, Wallet, Wrench, CalendarClock, FileText, Truck, PiggyBank } from "lucide-react";
import { COLORS, HEAD } from "../lib/theme";
import { traerTurnosProximos, DIAS_AVISO } from "../lib/turnos";

const ITEMS = [
  { href: "/", label: "Panel general", icon: LayoutGrid },
  { href: "/caja", label: "Caja", icon: PiggyBank },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/autos", label: "Autos", icon: Car },
  { href: "/turnos", label: "Turnos", icon: CalendarClock },
  { href: "/movimientos", label: "Ingresos y egresos", icon: Wallet },
  { href: "/documentos", label: "Presupuestos", icon: FileText },
  { href: "/proveedores", label: "Proveedores", icon: Truck },
];

export default function NavBar() {
  const pathname = usePathname();
  // Turnos de hoy y los próximos días que todavía no llegaron.
  const [proximos, setProximos] = useState(0);
  useEffect(() => {
    const contar = () => traerTurnosProximos().then((l) => setProximos(l.filter((t) => !t.llegado).length)).catch(() => {});
    contar();
    window.addEventListener("turnos-cambio", contar);
    return () => window.removeEventListener("turnos-cambio", contar);
  }, []);
  const aviso = (it) =>
    it.href === "/turnos" && proximos > 0 ? (
      <span title={`Turnos de hoy y los próximos ${DIAS_AVISO} días`} style={{ minWidth: 18, height: 18, padding: "0 5px", borderRadius: 9, background: COLORS.accent, color: "#1A1204", fontSize: 11, fontWeight: 600, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
        {proximos}
      </span>
    ) : null;

  return (
    <>
      {/* Sidebar (desktop) */}
      <div
        className="hidden md:flex"
        style={{
          width: 224,
          flexShrink: 0,
          padding: 16,
          flexDirection: "column",
          gap: 4,
          borderRight: `1px solid ${COLORS.border}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 20, paddingLeft: 8 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: COLORS.accentDim,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Wrench size={16} color={COLORS.accent} />
          </div>
          <div>
            <div style={{ fontSize: 14, color: COLORS.text }}>Taller Camejo</div>
            <div style={{ fontSize: 11, color: COLORS.textMuted }}>gestión interna</div>
          </div>
        </div>

        {ITEMS.map((it) => {
          const active = pathname === it.href;
          return (
            <Link key={it.href} href={it.href}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 16px",
                  borderRadius: 6,
                  fontSize: 14,
                  background: active ? COLORS.accentDim : "transparent",
                  color: active ? COLORS.accent : COLORS.textMuted,
                  ...HEAD,
                }}
              >
                <it.icon size={17} />
                {it.label}
                {aviso(it)}
              </div>
            </Link>
          );
        })}
      </div>

      {/* Top bar (mobile) */}
      <div
        className="flex md:hidden"
        style={{ alignItems: "center", gap: 8, padding: "12px", borderBottom: `1px solid ${COLORS.border}` }}
      >
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: 6,
            background: COLORS.accentDim,
                        display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Wrench size={14} color={COLORS.accent} />
        </div>
        <div style={{ fontSize: 14, color: COLORS.text }}>Taller Camejo</div>
      </div>
      <div
        className="flex md:hidden nav-scroll"
        style={{ alignItems: "center", gap: 8, padding: "8px 12px", overflowX: "auto", borderBottom: `1px solid ${COLORS.border}` }}
      >
        {ITEMS.map((it) => {
          const active = pathname === it.href;
          return (
            <Link key={it.href} href={it.href}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  borderRadius: 6,
                  fontSize: 12,
                  whiteSpace: "nowrap",
                  background: active ? COLORS.accentDim : "transparent",
                  color: active ? COLORS.accent : COLORS.textMuted,
                  border: `1px solid ${active ? COLORS.accent : COLORS.border}`,
                  ...HEAD,
                }}
              >
                <it.icon size={14} />
                {it.label}
                {aviso(it)}
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
