import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const run = args => execFileSync(process.execPath, args, {cwd: root, stdio: 'inherit'});
run(['node_modules/vite/bin/vite.js', 'build', '--config', 'vite.library.config.ts']);
run(['node_modules/typescript/bin/tsc', '-p', 'tsconfig.build.json']);
writeFileSync(new URL('../dist/hgridx.css', import.meta.url), readFileSync(new URL('../src/HGridX.css', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('../src/widgets/Widget.css', import.meta.url), 'utf8'));
writeFileSync(new URL('../dist/style.d.ts', import.meta.url), 'export {};\n');
