import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { validateWidget, parseModelJson } from '../src/widgetSchema.js'
import { localIntent } from '../src/ai.js'

const golden = JSON.parse(fs.readFileSync(new URL('./golden.json', import.meta.url), 'utf8'))

test('golden widget definitions validate against the allowed widget schema', () => {
  const samples = [
    { type: 'note', title: 'Not', content: 'Metin' },
    { type: 'todo', title: 'Görev', items: ['Bir'] },
    { type: 'countdown', title: 'Sınav', target: '2027-01-15T09:00:00' },
    { type: 'link', title: 'Site', url: 'https://example.com' },
    { type: 'clock', title: 'Saat', timezone: 'Europe/Istanbul' },
    { type: 'progress', title: 'Hedef', value: 45 },
    { type: 'budget', title: 'Bütçe', currency: 'TRY', total: 1000, spent: 100 },
    { type: 'weather', title: 'Antalya hava durumu', city: 'Antalya', temperature: 14, feelsLike: 12, humidity: 60, windSpeed: 8, weatherCode: 2 }
  ]
  for (const sample of samples) assert.equal(validateWidget(sample).type, sample.type)
})

test('golden intent set maps 10 sample prompts to expected widget types in demo mode', () => {
  assert.equal(golden.length, 10)
  for (const item of golden) {
    const result = localIntent(item.intent, [])
    assert.equal(result.action, 'create')
    assert.equal(result.widget.type, item.expectedType, item.intent)
  }
})

test('invalid widget types are rejected', () => {
  assert.throws(() => validateWidget({ type: 'html', title: 'Unsafe' }), /Desteklenmeyen/)
})

test('invalid countdown date is rejected', () => {
  assert.throws(() => validateWidget({ type: 'countdown', title: 'Tarih', target: 'not-a-date' }), /geçerli bir tarih/)
})

test('model output parser rejects malformed JSON', () => {
  assert.throws(() => parseModelJson('not json'), /JSON biçiminde değil/)
})

test('model output parser accepts JSON code fences', () => {
  assert.deepEqual(parseModelJson('```json\n{"action":"delete","id":"x"}\n```'), { action: 'delete', id: 'x' })
})
