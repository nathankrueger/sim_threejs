// HTTPS (self-signed, .cert/) when VITE_HTTPS=1 — needed on LAN addresses because
// browsers only enable AudioWorklet (the diesel engine synth) in secure contexts.
import fs from 'node:fs';
import { defineConfig } from 'vite';

const useHttps = process.env.VITE_HTTPS === '1' && fs.existsSync('.cert/key.pem');
const https = useHttps ? { key: fs.readFileSync('.cert/key.pem'), cert: fs.readFileSync('.cert/cert.pem') } : undefined;

// Build stamp shown in the HUD so you can tell which copy you're running.
const stamp = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default defineConfig(({ command }) => ({
  define: { __BUILD_STAMP__: JSON.stringify(command === 'build' ? `build ${stamp}` : 'live dev') },
  server: { https },
  preview: { https },
}));
