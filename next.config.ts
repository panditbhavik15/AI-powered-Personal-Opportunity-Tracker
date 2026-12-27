import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // unpdf bundles PDF.js; keep it outside the server bundle so its worker
  // assets load correctly in the Node.js runtime.
  serverExternalPackages: ["unpdf"],
  // Resume uploads allow PDFs up to 5 MB. Server Actions default to a 1 MB
  // request body limit, so raise it with room for multipart form overhead.
  experimental: {
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
