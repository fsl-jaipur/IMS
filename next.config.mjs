/** Backend API base URL (e.g. https://ims-backend-o91o.onrender.com/api), from .env. */
const BACKEND_API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api').replace(/\/$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The browser calls /api/* on this app and Next.js forwards it to the backend. To the browser the
  // backend's httpOnly login cookie then belongs to this app, so SameSite=Lax works and no
  // cross-site cookie (blocked by Safari and private windows) is needed.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_API_URL}/:path*` }];
  },
};

export default nextConfig;
