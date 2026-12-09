import type { NextConfig } from "next";

// Front 100 % statique : `next build` produit le dossier out/.
// La fonction Python api/simulate.py est déployée à part par Vercel (voir vercel.json).
// Pas de trailingSlash : il ajouterait une redirection /api/simulate -> /api/simulate/.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
