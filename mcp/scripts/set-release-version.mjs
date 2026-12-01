// Usage: node mcp/scripts/set-release-version.mjs <version>
// Writes the release version into mcp/stdio/package.json before npm publish.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const version = process.argv[2]

if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  throw new Error('version must be a plain semver such as 1.2.3')
}

const packageJsonPath = path.join(root, 'mcp/stdio/package.json')
const json = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
json.version = version
writeFileSync(packageJsonPath, `${JSON.stringify(json, null, 2)}\n`)
