import assert from 'node:assert/strict'
import test from 'node:test'
import type { Dataset } from '../scripts/catalog.ts'
import data from './catalog.json' with { type: 'json' }
import { loadStudy } from './requirements.ts'
import { fromSearch, toSearch, type View } from './url.ts'

const catalog = data as Dataset[]

test('the address restores search, filters, requirements, sort and view', () => {
  const view: View = {
    query: 'smart meter',
    selection: { filters: { category: ['Customer energy use'], resolution: ['30 min', '1 hr'] }, year: '2013', minBuses: '' },
    rules: [{ facet: 'origins', label: 'Measured', priority: 'Required' }, { facet: 'householdMetadata', label: 'PV capacity', priority: 'Preferred' }],
    sort: 'Name A–Z',
    list: true,
  }
  const search = toSearch(view)
  assert.match(search, /q=smart\+meter/)
  assert.deepEqual(fromSearch(search, catalog), view)
})

test('the load disaggregation study keeps its short address', () => {
  const view: View = { query: '', selection: { filters: {}, year: '', minBuses: '' }, rules: loadStudy, sort: 'Featured', list: false }
  assert.equal(toSearch(view), '?study=load-disaggregation')
  assert.equal(fromSearch('?study=load-disaggregation', catalog).rules, loadStudy)
  assert.equal(toSearch({ ...view, rules: [] }), '')
})

test('unknown or malformed values are ignored', () => {
  const view = fromSearch('?category=Nonsense&region=Germany&require=bogus:Measured&prefer=Measured&year=20&buses=0&sort=x', catalog)
  assert.deepEqual(view.selection, { filters: { region: ['Germany'] }, year: '', minBuses: '' })
  assert.deepEqual(view.rules, [])
  assert.equal(view.sort, 'Featured')
})
