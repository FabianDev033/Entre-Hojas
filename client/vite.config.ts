import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // En Vercel, sin VITE_API_URL el client pediría la API a localhost: mejor que falle el build.
  if (process.env.VERCEL && !loadEnv(mode, process.cwd(), 'VITE_').VITE_API_URL) {
    throw new Error('Falta VITE_API_URL: cargala en Vercel con la url de la API (https://...).');
  }
  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': 'http://127.0.0.1:3000',
        '/uploads': 'http://127.0.0.1:3000',
      },
    },
    resolve: {
      dedupe: ["react", "react-dom"],
    },
  };
});
