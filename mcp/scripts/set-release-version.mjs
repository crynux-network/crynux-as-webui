// Usage: node mcp/scripts/set-release-version.mjs <version> <stdio|webui>
// Writes the release version into the files owned by the selected target.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const [version, target] = process.argv.slice(2)

if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  throw new Error('version must be a plain semver such as 1.2.3')
}

function updateJson(relativePath, update) {
  const file = path.join(root, relativePath)
  const json = JSON.parse(readFileSync(file, 'utf8'))
  update(json)
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`)
}

const targets = {
  stdio() {
    updateJson('mcp/stdio/package.json', (json) => {
      json.version = version
    })
  },
  webui() {
    const content = `export const mcpDownloads = {
  version: '${version}',
  npmPackage: '@crynux/crynux-as-mcp',
}
`
    writeFileSync(path.join(root, 'src/content/mcp-downloads.js'), content)
  },
}

if (!Object.hasOwn(targets, target ?? '')) {
  throw new Error(`target must be one of: ${Object.keys(targets).join(', ')}`)
}
targets[target]()
