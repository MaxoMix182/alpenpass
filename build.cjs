const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = __dirname;
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const bundle = execFileSync(process.argv[2] || 'esbuild', [
  'terrain.js',
  '--bundle',
  '--minify',
  '--format=iife',
  '--define:import.meta.url=document.baseURI',
  '--alias:three=./vendor/three/build/three.module.js',
  '--legal-comments=inline'
], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });

const assets = {};
for (const name of fs.readdirSync(path.join(root, 'assets'), { recursive: true })) {
  const ext = path.extname(name);
  const type = { '.wav':'audio/wav', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png',
    '.wasm': 'application/wasm', '.js': 'application/javascript' }[ext];
  if (!type) continue;
  const bytes = fs.readFileSync(path.join(root, 'assets', name));
  assets[name.replaceAll('\\', '/')] = 'data:' + type + ';base64,' + bytes.toString('base64');
}

const license = read('vendor/three/LICENSE').replace(/--/g, '—');
const script = 'globalThis.alpenAssets = ' + JSON.stringify(assets) + ';\n' + bundle;
const html = read('index.html')
  .replace('<link rel="stylesheet" href="terrain.css">', () => '<style>\n' + read('terrain.css') + '</style>')
  .replace(/\s*<script type="importmap">[\s\S]*?<\/script>/, '')
  .replace('<script type="module" src="terrain.js"></script>', () =>
    '<!-- Three.js\n' + license + '\n-->\n<script>\n'
    + script.replace(/<\/script/gi, '<\\/script') + '\n</script>');
fs.writeFileSync(path.join(root, 'alpenpass.html'), html);
