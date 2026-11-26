// Assembles dist-artifact/ into one self-contained HTML page (inline CSS + classic inline script).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-artifact';
const files = readdirSync(dir);
const js = readFileSync(join(dir, 'app.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
const cssFile = files.find((f) => f.endsWith('.css'));
const css = cssFile ? readFileSync(join(dir, cssFile), 'utf8').replace(/<\/style/gi, '<\\/style') : '';

const html = `<title>FuelStream One</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
${css}
</style>
<div id="root"></div>
<script>
${js}
</script>
`;
writeFileSync(join(dir, 'fuelstream-one.html'), html);
console.log(`wrote ${dir}/fuelstream-one.html (${Math.round(html.length / 1024)} KB)`);
