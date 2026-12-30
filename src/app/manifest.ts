import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Prime · Personal OS",
    short_name: "Prime",
    description: "Gimnasio, hábitos y progreso RPG. Funciona sin conexión.",
    lang: "es",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0d0c0a",
    theme_color: "#0d0c0a",
    categories: ["health", "fitness", "lifestyle", "productivity"],
    icons: [
      { src: "/icons/casco-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/casco-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/casco-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Entrenar", short_name: "Entrenar", url: "/gym", icons: [{ src: "/icons/casco-192.png", sizes: "192x192" }] },
      { name: "Hábitos de hoy", short_name: "Hoy", url: "/", icons: [{ src: "/icons/casco-192.png", sizes: "192x192" }] },
    ],
  };
}
