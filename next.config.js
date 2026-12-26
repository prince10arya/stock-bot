/** @type {import('next').NextConfig} */
module.exports = {
  experimental: {
    // Load Laminar from node_modules instead of bundling it.
    serverComponentsExternalPackages: ['@lmnr-ai/lmnr']
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        port: '',
        pathname: '**'
      }
    ]
  }
}
