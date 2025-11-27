import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // Isso garante que o código antigo que usa process.env não quebre,
    // embora o ideal seja usar import.meta.env no Vite.
    'process.env': {}
  }
});