import assert from 'node:assert/strict'
import test from 'node:test'
import type { Dataset } from '../scripts/catalog.ts'
import data from './catalog.json' with { type: 'json' }
import { disaggregation, hasTerms, matches, keywords, searchText, type Filters } from './search.ts'

function find(id: string) {
  const d = (data as Dataset[]).find(d => d.id === id)
  assert.ok(d)
  return d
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
  const terms = keywords('OpenDSS  smart-meter United States')
  assert.ok(hasTerms(searchText(find('iowa')), terms))
  assert.ok(!hasTerms(searchText(find('smart-ds')), terms))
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
