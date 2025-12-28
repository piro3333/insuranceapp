/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "standalone", // Required for Docker/Container deployment
  experimental: {
    typedRoutes: true,
  },
};

module.exports = nextConfig;

