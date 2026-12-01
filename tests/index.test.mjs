import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
test('likha-plugin-ai v0.1.0 source exports Chrome Gemini Nano detector', () => {
  const src = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8')
  assert.ok(src.includes('export async function detectChromeNano'))
})
