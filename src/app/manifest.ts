import type { MetadataRoute } from "next";
import { t } from "@/i18n";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: t.meta.title,
    short_name: t.meta.shortName,
    description: t.meta.description,
    lang: "es",
    start_url: "/ruedas",
    scope: "/",
    display: "standalone",
    background_color: "#f7f7f6",
    theme_color: "#ffffff",
    icons: [
      { src: "/iconos/192.png", sizes: "192x192", type: "image/png" },
      { src: "/iconos/512.png", sizes: "512x512", type: "image/png" },
      { src: "/iconos/adaptable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
