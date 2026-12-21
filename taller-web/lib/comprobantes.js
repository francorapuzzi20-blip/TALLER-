import { supabase } from "./supabaseClient";

const BUCKET = "comprobantes"; // privado: sólo se abre con sesión iniciada

// Achica fotos grandes del celular antes de subirlas (máx. 1600 px, JPG).
async function prepararArchivo(file) {
  if (!file.type.startsWith("image/")) return { blob: file, ext: file.type === "application/pdf" ? "pdf" : "bin", tipo: file.type };
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = mal;
      i.src = url;
    });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82));
    return { blob, ext: "jpg", tipo: "image/jpeg" };
  } catch {
    return { blob: file, ext: "jpg", tipo: file.type };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Sube el archivo y devuelve la ruta guardada (o lanza error).
export async function subirComprobante(proveedorId, movId, file) {
  const { blob, ext, tipo } = await prepararArchivo(file);
  const ruta = `${proveedorId}/${movId}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, blob, { contentType: tipo, upsert: false });
  if (error) throw error;
  return ruta;
}

// Link temporal (1 minuto) para ver la captura.
export async function urlComprobante(ruta) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function borrarComprobantes(rutas) {
  const lista = rutas.filter(Boolean);
  if (lista.length) await supabase.storage.from(BUCKET).remove(lista);
}
