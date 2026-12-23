import "./globals.css";
import AuthGate from "../components/AuthGate";

export const metadata = {
  title: "Taller Camejo",
  description: "Sistema de gestión del taller",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#12161A",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
