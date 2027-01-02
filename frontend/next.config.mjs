/** @type {import('next').NextConfig} */
const backendInternalUrl = String(process.env.BACKEND_INTERNAL_URL || "")
  .trim()
  .replace(/\/+$/, "");

const nextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async rewrites() {
    if (!backendInternalUrl) {
      return [];
    }
    return [
      {
        source: "/api/:path*",
        destination: `${backendInternalUrl}/api/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${backendInternalUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
