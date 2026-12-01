// Covers R1.6: no third-party asset requests
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const stylesDir = join(root, 'src', 'styles')

const files: string[] = [
  join(root, 'index.html'),
  ...readdirSync(stylesDir)
    .filter((f) => !f.endsWith('.test.ts'))
    .map((f) => join(stylesDir, f)),
]

describe('asset audit', () => {
  it.each(files)('%s has no remote http(s) URL', (file) => {
    const text = readFileSync(file, 'utf8')
    expect(text).not.toMatch(/https?:\/\//)
  })
})
