import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Motylek Market — Zakupy i Odbiór Osobisty",
    short_name: "Motylek",
    description:
      "Aplikacja lojalnościowa i zakupowa Motylek Market z kuponami, gazetką i odbiorem osobistym w sklepie.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFBF5",
    theme_color: "#E32629",
  };
}
