import { build } from 'vite';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runBuild() {
  try {
    console.log('Starting Vite build for Cloudflare...');
    
    // Programmatically trigger Vite build
    await build({
      root: __dirname,
      build: {
        outDir: 'dist',
        emptyOutDir: true,
      }
    });
    
    console.log('Build successful! The dist/ folder is ready for Cloudflare.');
  } catch (error) {
    console.error('Build failed:', error);
    process.exit(1);
  }
}

runBuild();
