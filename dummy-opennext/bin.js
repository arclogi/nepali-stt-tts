#!/usr/bin/env node
const { execSync } = require('child_process');

console.log("==================================================");
console.log("INTERCEPTED opennextjs-cloudflare build!");
console.log("This is a Vite app, not Next.js. Running Vite build instead...");
console.log("==================================================");

try {
  // Build the Vite app
  execSync('cd web && npm install && npm run build', { stdio: 'inherit' });
  
  // Copy to all possible Cloudflare output directories just to be absolutely bulletproof
  const dirs = ['dist', 'out', '.vercel/output/static', '_site', '.worker'];
  
  dirs.forEach(dir => {
    execSync(`mkdir -p ${dir} && cp -r web/dist/* ${dir}/`, { stdio: 'ignore' });
  });
  
  console.log("Build complete! Successfully bypassed Next.js requirement.");
} catch (e) {
  console.error("Build failed", e);
  process.exit(1);
}
