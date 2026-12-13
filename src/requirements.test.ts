import assert from 'node:assert/strict'
import test from 'node:test'
import type { Dataset } from '../scripts/catalog.ts'
import data from './catalog.json' with { type: 'json' }
import { evaluate, loadStudy, rank, status, type Constraints, type Rule } from './requirements.ts'

function find(id: string) {
  const d = (data as Dataset[]).find(d => d.id === id)
  assert.ok(d)
  return d
}

const noLimits: Constraints = { filters: {}, year: '', minBuses: '' }

test('required rules gate results while preferred rules contribute to the score', () => {
  const smart = evaluate(find('smart-ds'), loadStudy, noLimits)
  const heapo = evaluate(find('heapo'), loadStudy, noLimits)

  assert.equal(smart.missing.length, 0)
  assert.equal(smart.score, 2)
  assert.equal(smart.total, 4)
  assert.deepEqual(heapo.missing.map(c => c.label), ['Grid topology'])
  assert.equal(heapo.score, 4)
})

test('rank separates exact matches from one-missing alternatives', () => {
  const ranked = rank(['smart-ds', 'heapo', 'refit'].map(find), loadStudy, noLimits)

  assert.deepEqual(ranked.results.map(r => r.d.id), ['smart-ds'])
  assert.deepEqual(ranked.alternatives.map(r => r.d.id), ['heapo', 'refit'])
})

test('unknown and unavailable criteria are not treated as available', () => {
  const smart = find('smart-ds')
  assert.equal(status(smart, { facet: 'variables', label: 'Not a variable' }), 'Unknown')
  assert.equal(status(find('lianderpower'), { facet: 'requirements', label: 'Household load time series' }), 'Unavailable')

  const rules: Rule[] = [
    { facet: 'requirements', label: 'Grid topology', priority: 'Required' },
    { facet: 'variables', label: 'Not a variable', priority: 'Required' },
  ]
  assert.equal(rank([smart], rules, noLimits).results.length, 0)
})

test('variable timing follows the matching series', () => {
  const limits = (resolution: string): Constraints => ({ filters: { resolution: [resolution] }, year: '2020', minBuses: '' })
  const weather = { facet: 'variables' as const, label: 'Weather' }

  assert.equal(status(find('lianderpower'), weather, limits('5 min')), 'Outside time filter')
  assert.equal(status(find('lianderpower'), weather, limits('1 hr')), 'Available')
})

test('all required variables must be present', () => {
  const rules: Rule[] = [
    { facet: 'variables', label: 'Electricity demand', priority: 'Required' },
    { facet: 'variables', label: 'Weather', priority: 'Required' },
  ]
  assert.equal(evaluate(find('heapo'), rules, noLimits).missing.length, 0)
  assert.deepEqual(evaluate(find('refit'), rules, noLimits).missing.map(c => c.label), ['Weather'])
})

test('preference-only rules order candidates by available preferences', () => {
  const rules: Rule[] = ['PV capacity', 'EV presence', 'Number of residents'].map(label => ({
    facet: 'householdMetadata', label, priority: 'Preferred',
  }))
  const ranked = rank(['refit', 'smart-ds', 'heapo'].map(find), rules, noLimits)

  assert.deepEqual(ranked.results.map(r => [r.d.id, r.score]), [
    ['heapo', 3], ['smart-ds', 2], ['refit', 1],
  ])
})
