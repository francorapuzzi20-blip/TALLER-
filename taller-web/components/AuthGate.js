"use client";
import { useEffect, useState } from "react";
import { Wrench, LogOut } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { COLORS, HEAD } from "../lib/theme";

// Pide usuario y contraseña antes de mostrar la página.
export default function AuthGate({ children }) {
  const [estado, setEstado] = useState("cargando"); // cargando | fuera | dentro
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEstado(data.session ? "dentro" : "fuera"));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setEstado(session ? "dentro" : "fuera"));
    return () => sub.subscription.unsubscribe();
  }, []);

  const entrar = async (e) => {
    e.preventDefault();
    if (entrando) return;
    setEntrando(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
    setEntrando(false);
    if (err) setError("Usuario o contraseña incorrectos.");
  };

  if (estado === "cargando") {
    return <div style={{ minHeight: "100vh", background: COLORS.bg }} />;
  }

  if (estado === "fuera") {
    const campo = { width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: 8, border: `1px solid ${COLORS.border}`, background: COLORS.bg, color: COLORS.text, fontSize: 16 };
    return (
      <div style={{ minHeight: "100vh", background: COLORS.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, ...HEAD }}>
        <form onSubmit={entrar} style={{ width: "100%", maxWidth: 360, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: COLORS.accentDim, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Wrench size={18} color={COLORS.accent} />
            </div>
            <div>
              <div style={{ color: COLORS.text, fontSize: 16 }}>Taller Camejo</div>
              <div style={{ color: COLORS.textMuted, fontSize: 12 }}>Ingresá para continuar</div>
            </div>
          </div>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo" required style={campo} />
          <input type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} placeholder="Contraseña" required style={campo} />
          {error && <div style={{ color: COLORS.expense, fontSize: 13 }}>{error}</div>}
          <button type="submit" disabled={entrando} style={{ padding: "12px 16px", borderRadius: 8, border: "none", background: COLORS.accent, color: "#1A1204", fontSize: 15, cursor: "pointer", ...HEAD }}>
            {entrando ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      {children}
      <button
        onClick={() => supabase.auth.signOut()}
        className="no-print"
        aria-label="Cerrar sesión"
        style={{ position: "fixed", left: 10, bottom: 10, zIndex: 50, display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", borderRadius: 999, border: `1px solid ${COLORS.border}`, background: COLORS.panel, color: COLORS.textMuted, fontSize: 12, cursor: "pointer" }}
      >
        <LogOut size={13} /> Salir
      </button>
    </>
  );
}
