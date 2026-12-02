import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

// Read the original source directly from Git. No checkout, clone, worktree or source copy.
// Both renderers use the same installed dependencies, machine, browser and benchmark harness.
const root = process.cwd();
const revision = process.argv[2] ?? '774a33c';
const commit = execFileSync('git', ['rev-parse', '--verify', `${revision}^{commit}`], {
  encoding: 'utf8',
}).trim();
const sources = new Map();
const files = execFileSync('git', ['ls-tree', '-r', '--name-only', commit, 'src'], {
  encoding: 'utf8',
})
  .trim()
  .split('\n');
for (const file of files)
  sources.set(
    path.resolve(root, file),
    execFileSync('git', ['show', `${commit}:${file}`], { encoding: 'utf8' }),
  );
const server = await createServer({
  server: { host: '127.0.0.1', port: 5174, strictPort: true, hmr: false },
  plugins: [
    {
      name: 'read-only-refinement-baseline',
      enforce: 'pre',
      load(id) {
        const file = id.split('?')[0];
        // PostCSS resolves @import through the filesystem rather than Vite's load hooks.
        // Inline the original layers so baseline CSS cannot read the current working tree.
        if (file === path.resolve(root, 'src/styles.css'))
          return ['foundation.css', 'charts.css', 'focused.css']
            .map((name) => sources.get(path.resolve(root, 'src/ui/styles', name)))
            .join('\n');
        return sources.get(file) ?? null;
      },
    },
  ],
});
await server.listen();
console.log(`Read-only baseline ${commit} at http://127.0.0.1:5174`);
const current = await createServer({
  server: { host: '127.0.0.1', port: 5175, strictPort: true, hmr: false },
});
await current.listen();
console.log('Current implementation at http://127.0.0.1:5175 (HMR disabled for measurements)');
