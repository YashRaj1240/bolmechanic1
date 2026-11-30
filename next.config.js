/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ['msedge-tts', 'ws'],
  },
};

module.exports = nextConfig;
