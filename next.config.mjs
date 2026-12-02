/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Registration includes a resized photo.
  experimental: { serverActions: { bodySizeLimit: '2mb' } },
};

export default nextConfig;
