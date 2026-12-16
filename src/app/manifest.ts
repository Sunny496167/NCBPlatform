import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NCB Premier League",
    short_name: "NCBPL",
    description:
      "Official single-league cricket operations platform for live auctions, tournament scheduling, ball-by-ball scoring, and public match centers.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#060911",
    theme_color: "#060911",
    categories: ["sports", "entertainment"],
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Live Matches",
        short_name: "Matches",
        description: "Open live cricket scores and match center",
        url: "/matches",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
      {
        name: "Live Auction Room",
        short_name: "Auction",
        description: "Watch real-time franchise player bidding",
        url: "/auction",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
      {
        name: "Tournaments & Points",
        short_name: "Standings",
        description: "View tournament points tables and fixtures",
        url: "/tournaments",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
    ],
  };
}
