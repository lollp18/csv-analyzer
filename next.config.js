/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: {
    allowedDevOrigins: [
      'https://3000-firebase-csv-analyzer-1761208208415.cluster-64pjnskmlbaxowh5lzq6i7v4ra.cloudworkstations.dev',
      'local-origin.dev', '*.local-origin.dev',
    ],
  },
};

module.exports = nextConfig;