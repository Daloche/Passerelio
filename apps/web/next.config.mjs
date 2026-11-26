import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
export default {
  transpilePackages: ['@passerelio/core', '@passerelio/rules-fr', '@passerelio/facturx', '@passerelio/pa'],
  serverExternalPackages: ['pdfjs-dist', 'pdf-lib'],
  turbopack: { root: fileURLToPath(new URL('../..', import.meta.url)) },
  poweredByHeader: false,
};
