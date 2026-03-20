import { copyFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

const distDir = resolve(__dirname, 'dist');
const serverWebDir = resolve(__dirname, '..', 'server', 'web');

console.log('Copying dist files to server/web...');

// Remove existing files in server/web
if (existsSync(serverWebDir)) {
  rmSync(serverWebDir, { recursive: true, force: true });
}

// Create server/web directory
mkdirSync(serverWebDir, { recursive: true });

// Copy all files from dist to server/web
function copyDirRecursive(src, dest) {
  mkdirSync(dest, { recursive: true });
  
  const entries = readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
      console.log(`Copied: ${entry.name}`);
    }
  }
}

copyDirRecursive(distDir, serverWebDir);

console.log('Done! Files copied to server/web');
