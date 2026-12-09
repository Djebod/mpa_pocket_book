/** @type {import('next').NextConfig} */
const firebaseProjectId = process.env.NEXT_PUBLIC_FB_PROJECT_ID;

const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Meneruskan halaman login Firebase (/__/auth/...) lewat domain aplikasi
  // sendiri. Dengan ini NEXT_PUBLIC_FB_AUTH_DOMAIN boleh diisi domain
  // aplikasi (bukan xxx.firebaseapp.com), sehingga popup Google menulis
  // "to continue to <domain aplikasi>".
  async rewrites() {
    if (!firebaseProjectId) return [];
    return [
      {
        source: "/__/auth/:path*",
        destination: `https://${firebaseProjectId}.firebaseapp.com/__/auth/:path*`,
      },
    ];
  },
};

export default nextConfig;
