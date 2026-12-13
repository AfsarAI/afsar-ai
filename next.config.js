/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  outputFileTracingIncludes: {
    '/api/**': ['./data/**/*', './content/**/*'],
    '/admin': ['./data/**/*', './content/**/*'],
  },
};

module.exports = nextConfig;
