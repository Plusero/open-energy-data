import assert from 'node:assert/strict'
import test from 'node:test'
import type { Dataset } from '../scripts/catalog.ts'
import data from './catalog.json' with { type: 'json' }
import { disaggregation, interval, matches, parse, relevance, searchIndex, similar, suggest, type Filters } from './search.ts'

function find(id: string) {
  const d = (data as Dataset[]).find(d => d.id === id)
  assert.ok(d)
  return d
}

const catalog = data as Dataset[]
const indexes = catalog.map(searchIndex)
function search(query: string) {
  const concepts = parse(query)
  return catalog.map((d, i) => ({ id: d.id, score: relevance(indexes[i], concepts) }))
    .filter(r => r.score > 0).sort((a, b) => b.score - a.score).map(r => r.id)
}

test('variable, sampling interval and year must belong to the same series', () => {
  const power = find('lianderpower')
  assert.ok(matches(power, { variables: ['Weather'], resolution: ['1 hr'] }, '2020', ''))
  assert.ok(!matches(power, { variables: ['Weather'], resolution: ['5 min'] }, '2020', ''))
  const wave = { variables: ['Wave height'], resolution: ['1 min'] }
  assert.ok(!matches(find('pawp'), wave, '2009', ''))
  assert.ok(matches(find('pawp'), wave, '2017', ''))
  assert.ok(!matches(find('pawp'), { variables: ['Active power'], resolution: ['1 min'] }, '', ''))
})

test('sampling intervals use a readable unit', () => {
  assert.deepEqual([1 / 16000, 1 / 6400, 1 / 15, 60, 604800].map(interval), ['16 kHz', '6.4 kHz', '15 Hz', '1 min', '7 day'])
})

test('filters allow alternatives within a field and require all chosen fields', () => {
  const filters: Filters = { region: ['Switzerland', 'United Kingdom'], origins: ['Measured'], access: ['Direct download'] }
  assert.ok(matches(find('refit'), filters, '', ''))
  assert.ok(matches(find('heapo'), filters, '', ''))
  assert.ok(!matches(find('ausgrid'), filters, '', ''))
  assert.ok(!matches(find('glass'), { origins: ['Measured'] }, '', ''))
  assert.ok(matches(find('worldwide-load'), { access: ['Direct download'] }, '', ''))
})

test('network filters use documented case sizes and time series', () => {
  const filters: Filters = { network: ['Distribution'], profiles: ['Includes time series'] }
  assert.ok(matches(find('iowa'), filters, '', '296'))
  assert.ok(!matches(find('iowa'), filters, '', '297'))
  assert.ok(!matches(find('smart-ds'), filters, '', '200'))
  assert.ok(!matches(find('202-bus'), filters, '', '200'))
})

test('search combines terms across text and metadata', () => {
  const concepts = parse('OpenDSS  smart-meter United States')
  assert.ok(relevance(searchIndex(find('iowa')), concepts) > 0)
  assert.ok(relevance(searchIndex(find('smart-ds')), concepts) === 0)
})

test('search understands research vocabulary, abbreviations and word forms', () => {
  assert.ok(search('NILM').includes('refit'))
  assert.ok(search('smart meters UK').includes('low-carbon-london'))
  assert.ok(!search('smart meter').includes('smart-ds'))
  assert.ok(search('load forecasting').includes('entsoe'))
  assert.ok(search('cyber attack').includes('ieee30-fdia'))
  assert.ok(search('USA').includes('smart-ds'))
  assert.ok(search('residential').includes('refit'))
  assert.ok(!search('EV').includes('multi-source-events'))
  assert.ok(!search('England').includes('ausgrid'))
  assert.ok(search('BESS').includes('rwth-home-storage'))
  assert.ok(search('Danish').includes('solete'))
  assert.ok(search('CO2').includes('open-grid-emissions'))
})

test('titles rank above passing mentions', () => {
  const weather = search('weather')
  assert.ok(weather.indexOf('knmi') < weather.indexOf('heapo'))
  assert.ok(weather.indexOf('solcast') < weather.indexOf('smart-ds'))
  assert.equal(search('OPF')[0], 'pglib-opf')
})

test('misspelt words suggest a query that finds datasets', () => {
  assert.equal(suggest('weahter', indexes), 'weather')
  assert.equal(suggest('houshold eletricity', indexes), 'household electricity')
  assert.equal(suggest('weather', indexes), undefined)
  assert.equal(suggest('battery', indexes), undefined)
})

test('similar datasets share category and variables', () => {
  const related = similar(find('refit'), catalog).map(d => d.id)
  assert.equal(related.length, 3)
  assert.ok(!related.includes('refit'))
  assert.ok(related.every(id => find(id).category === 'customer-energy-use'))
})

test('load disaggregation needs household series, network connections and linked metadata together', () => {
  const study = { requirements: disaggregation }
  const eligible = (id: string) => matches(find(id), study, '', '')
  assert.ok(eligible('smart-ds'))
  assert.ok(!eligible('iowa'))
  assert.ok(!eligible('go-e'))
  assert.ok(!eligible('heapo'))
  assert.ok(!eligible('ausgrid'))
  assert.ok(!eligible('cigre-lv'))
  assert.ok(matches(find('smart-ds'), { ...study, resolution: ['15 min'] }, '2018', ''))
  assert.ok(!matches(find('smart-ds'), { ...study, resolution: ['1 hr'] }, '2018', ''))
})

test('household fields are cumulative and do not infer ownership from a charging series', () => {
  const fields = ['PV capacity', 'EV presence']
  assert.ok(matches(find('smart-ds'), { householdMetadata: fields }, '', ''))
  assert.ok(!matches(find('ausgrid'), { householdMetadata: fields }, '', ''))
  assert.ok(!matches(find('pecan-street'), { householdMetadata: ['EV presence'] }, '', ''))
  const all = { householdMetadata: [...fields, 'Number of residents'] }
  assert.ok(matches(find('heapo'), all, '', ''))
  assert.ok(!matches(find('smart-ds'), all, '', ''))
  assert.ok(!matches(find('heapo'), { ...all, requirements: ['Grid topology'] }, '', ''))
  assert.ok(!matches(find('alliander-smart-meters'), { requirements: ['Household load time series'], resolution: ['1 hr'] }, '', ''))
})
