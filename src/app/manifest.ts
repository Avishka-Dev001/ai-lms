import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Marginalia",
    short_name: "Marginalia",
    description: "Quizzes grounded in your own course material, reviewed by you and graded by the server.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f3ea",
    theme_color: "#1e1a16",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
