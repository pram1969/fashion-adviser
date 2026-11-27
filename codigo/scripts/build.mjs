import { build } from 'esbuild'
import { compile } from 'tailwindcss'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
rmSync('dist', { recursive: true, force: true })
mkdirSync('dist')
cpSync('public', 'dist', { recursive: true })

await build({
  entryPoints: ['src/main.tsx'], bundle: true, minify: true, format: 'iife', jsx: 'automatic',
  outfile: 'dist/app.js', define: { 'process.env.NODE_ENV': '"production"' },
  nodePaths: (process.env.NODE_PATH ?? '').split(':').filter(Boolean),
})

const twDir = dirname(require.resolve('tailwindcss/package.json'))
const compiler = await compile(readFileSync('src/styles.css', 'utf8'), {
  loadStylesheet: async (id) => {
    const path = join(twDir, id === 'tailwindcss' ? 'index.css' : id.replace('tailwindcss/', ''))
    return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
  },
})
const candidates = readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f)).flatMap((f) => readFileSync(join('src', f), 'utf8').split(/[\s"'`{}]+/))
writeFileSync('dist/app.css', compiler.build(candidates))

// A versão da cache muda sempre que algum ficheiro muda.
const hash = createHash('sha256')
for (const f of readdirSync('dist').sort()) hash.update(readFileSync(join('dist', f)))
const sw = readFileSync('dist/sw.js', 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 10))
writeFileSync('dist/sw.js', sw)
