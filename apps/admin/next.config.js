/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@openscope/db", "@openscope/taxonomy"],
};

module.exports = nextConfig;

