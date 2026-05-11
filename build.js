// Bundler: concatenates all ES modules into a single non-module IIFE.
// Usage: node build.js
// Output: cad.js (referenced by index.html via a regular <script> tag).

const fs = require('fs');
const path = require('path');

const ORDER = [
  'geometry.js',
  'view.js',
  'model.js',
  'snap.js',
  'dimensions.js',
  'renderer.js',
  'tools.js',
  'persistence.js',
  'ui.js',
  'main.js',
];

function stripModuleSyntax(code) {
  // Drop all import statements (any line that begins with `import`).
  // Handle multi-line imports too (until the closing semicolon).
  code = code.replace(/^import\s[\s\S]*?from\s*['"][^'"]+['"];?\s*$/gm, '');
  code = code.replace(/^import\s*\{[\s\S]*?\}\s*from\s*['"][^'"]+['"];?\s*$/gm, '');
  code = code.replace(/^import\s+['"][^'"]+['"];?\s*$/gm, '');
  // Strip the `export` keyword (keep declarations).
  code = code.replace(/^export\s+(default\s+)?/gm, '');
  return code;
}

const parts = ['// Auto-generated bundle. Do not edit; rebuild from src/.\n(function () {\n"use strict";\n'];
for (const file of ORDER) {
  const full = path.join(__dirname, 'src', file);
  const src = fs.readFileSync(full, 'utf8');
  parts.push(`// === ${file} ===\n`);
  parts.push(stripModuleSyntax(src));
  parts.push('\n');
}
parts.push('})();\n');

fs.writeFileSync(path.join(__dirname, 'cad.js'), parts.join(''));
console.log('Wrote cad.js (' + fs.statSync(path.join(__dirname, 'cad.js')).size + ' bytes)');
