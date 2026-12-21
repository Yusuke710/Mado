// Ship an install-path-independent Chrome ID. Never include a signing key.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
  renameSync,
} from 'node:fs'
import { resolve, join } from 'node:path'
const read = (path) => execFileSync('git', ['show', 'HEAD:' + path])
const key = read('scripts/chrome-public-key.txt').toString().trim()
const id = createHash('sha256')
  .update(Buffer.from(key, 'base64'))
  .digest('hex')
  .slice(0, 32)
  .replace(/./g, (h) => String.fromCharCode(97 + parseInt(h, 16)))
if (id !== 'ajcnjonmdcobebhjfppkknjfoeoangfj')
  throw Error('Release does not match the Google sign-in callback')
const store = process.argv.includes('--store')
const manifest = JSON.parse(read('extension/manifest.json'))
if (!store) manifest.key = key
const artifact = store ? 'Mado-Store.zip' : 'Mado-Chrome.zip'
const files = execFileSync(
  'git',
  ['ls-tree', '-r', '--name-only', 'HEAD:extension'],
  { encoding: 'utf8' },
)
  .trim()
  .split('\n')
mkdirSync('dist', { recursive: true })
const stage = mkdtempSync(resolve('dist/.package-'))
try {
  for (const file of files) {
    if (
      !/^(icons\/\d+\.png|[a-z0-9-]+\.(?:html|js|mjs|svg|css|json|webp))$/.test(
        file,
      )
    )
      throw Error('Unexpected packaged file: ' + file)
    mkdirSync(join(stage, 'icons'), { recursive: true })
    const bytes =
      file === 'manifest.json'
        ? JSON.stringify(manifest, null, 2) + '\n'
        : read('extension/' + file)
    writeFileSync(join(stage, file), bytes)
  }
  execFileSync('zip', ['-q', '-X', 'Mado-Chrome.zip', ...files], { cwd: stage })
  renameSync(join(stage, 'Mado-Chrome.zip'), resolve('dist', artifact))
  console.log(
    'Packaged Mado ' +
      manifest.version +
      ' for ' +
      (store ? 'store upload' : id),
  )
} finally {
  rmSync(stage, { recursive: true, force: true })
}
