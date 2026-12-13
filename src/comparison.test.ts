import assert from 'node:assert/strict'
import test from 'node:test'
import type { Dataset } from '../scripts/catalog.ts'
import data from './catalog.json' with { type: 'json' }
import { comparison, exportTable } from './comparison.ts'

function find(id: string) {
  const d = (data as Dataset[]).find(d => d.id === id)
  assert.ok(d)
  return d
}

const limits = { filters: {}, year: '', minBuses: '' }

test('comparison marks equal and different rows and distinguishes unknown from unavailable', () => {
  const same = comparison([find('lianderpower'), find('lianderpower')], [], limits)
  assert.ok(same.every(row => !row.different))

  const rows = comparison([find('lianderpower'), find('pawp')], [], limits)
  const household = rows.find(row => row.label === 'Household load time series')
  assert.deepEqual(household, {
    label: 'Household load time series',
    cells: ['Unavailable', 'Unknown'],
    different: true,
  })
})

test('comparison keeps intervals paired with their component variables', () => {
  const rows = comparison([find('lianderpower')], [], limits)
  assert.equal(rows.find(row => row.label === 'Sampling interval')?.cells[0],
    'Grid loading · 5 min\nWeather, Temperature, Wind speed, Precipitation, Solar irradiance · 1 hr')
  assert.equal(rows.find(row => row.label === 'Coverage')?.cells[0],
    'Grid loading · 2013–2024\nWeather, Temperature, Wind speed, Precipitation, Solar irradiance · 2013–2024')
})

const escapedRows: Parameters<typeof exportTable>[2] = [
  { label: 'A|B', cells: ['quote " and, comma\nnext', 'x | y'], different: true },
  { label: 'LaTeX #_%&{}~^²³°', cells: ['https://example.test/a_b', 'line\nsecond'], different: true },
]

test('exportTable escapes CSV fields', () => {
  assert.equal(exportTable('CSV', ['One', 'Two'], escapedRows),
    '"Property","One","Two"\r\n"A|B","quote "" and, comma\nnext","x | y"\r\n"LaTeX #_%&{}~^²³°","https://example.test/a_b","line\nsecond"')
})

test('exportTable escapes Markdown cells and line breaks', () => {
  assert.equal(exportTable('Markdown', ['One', 'Two'], escapedRows),
    '| Property | One | Two |\n| --- | --- | --- |\n| A\\|B | quote " and, comma<br>next | x \\| y |\n| LaTeX #_%&{}~^²³° | https://example.test/a_b | line<br>second |')
})

test('exportTable escapes LaTeX text and wraps URLs', () => {
  const output = exportTable('LaTeX', ['One', 'Two'], escapedRows)
  assert.match(output, /A\|B & quote \\" and, comma\\newline next & x \\| y/)
  assert.match(output, /LaTeX \\#\\_\\%\\&\\{\\}\\textasciitilde\{\}\\textasciicircum\{\}\\textsuperscript\{2\}\\textsuperscript\{3\}\\textdegree\{\}/)
  assert.match(output, /\\url\{https:\/\/example\.test\/a_b\} & line\\newline second/)
})
