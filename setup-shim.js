const fs = require('fs');
const path = require('path');

const targetBin = path.join(__dirname, 'node_modules', '.bin', 'wrangler');
const sourceShim = path.join(__dirname, 'custom-wrangler.js');

if (fs.existsSync(sourceShim)) {
  try {
    // Read the custom shim content
    const content = fs.readFileSync(sourceShim, 'utf8');
    
    // Ensure node_modules/.bin exists
    const binDir = path.dirname(targetBin);
    if (!fs.existsSync(binDir)) {
      fs.mkdirSync(binDir, { recursive: true });
    }
    
    // Write shim to bin target
    fs.writeFileSync(targetBin, content, 'utf8');
    
    // Make target executable on Unix-based systems
    if (process.platform !== 'win32') {
      fs.chmodSync(targetBin, '755');
    }
    console.log('Successfully set up custom wrangler shim at ' + targetBin);
  } catch (err) {
    console.error('Failed to write wrangler shim: ', err);
  }
} else {
  console.error('Source shim file does not exist: ' + sourceShim);
}
