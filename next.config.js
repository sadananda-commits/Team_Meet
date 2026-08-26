/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Sensitive Jitsi/Supabase service-role secrets are never prefixed with
  // NEXT_PUBLIC_ and therefore never bundled to the client. See docs/ENVIRONMENT.md
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
    ],
  },
};

module.exports = nextConfig;
