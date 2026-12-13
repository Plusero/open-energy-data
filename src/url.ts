import type { Dataset } from '../scripts/catalog.ts'
import { facetKeys, options, type Facet, type Filters } from './search.ts'
import { loadStudy, same, type Constraints, type Rule } from './requirements.ts'

// The explorer state kept in the address, so a view can be reloaded, bookmarked and shared.
export type View = { query: string; selection: Constraints; rules: Rule[]; sort: string; list: boolean }

const sorts: Record<string, string> = { 'Name A–Z': 'name', 'Name Z–A': 'name-desc' }
const study = 'load-disaggregation'
const priorities = { require: 'Required', prefer: 'Preferred' } as const

export function isStudy(rules: Rule[]) {
  return rules.length === loadStudy.length && loadStudy.every(r => rules.some(n => same(n, r) && n.priority === r.priority))
}

export function toSearch({ query, selection: { filters, year, minBuses }, rules, sort, list }: View) {
  const params = new URLSearchParams()
  if (query.trim()) params.set('q', query.trim())
  for (const key of facetKeys) for (const label of filters[key] ?? []) params.append(key, label)
  if (year) params.set('year', year)
  if (minBuses) params.set('buses', minBuses)
  if (isStudy(rules)) params.set('study', study)
  else for (const r of rules) params.append(r.priority === 'Required' ? 'require' : 'prefer', `${r.facet}:${r.label}`)
  if (sorts[sort]) params.set('sort', sorts[sort])
  if (list) params.set('view', 'list')
  const text = params.toString()
  return text && '?' + text
}

// Unknown fields and labels are ignored, so outdated links still open.
export function fromSearch(search: string, data: Dataset[]): View {
  const params = new URLSearchParams(search)
  const known = (facet: string, label: string) => facetKeys.includes(facet as Facet) && options(data, facet as Facet).includes(label)
  const filters: Filters = {}
  for (const key of facetKeys) {
    const labels = [...new Set(params.getAll(key))].filter(label => known(key, label))
    if (labels.length) filters[key] = labels
  }
  const rules: Rule[] = []
  for (const [name, priority] of Object.entries(priorities)) for (const value of params.getAll(name)) {
    const split = value.indexOf(':')
    const rule = { facet: value.slice(0, split) as Facet, label: value.slice(split + 1), priority }
    if (split > 0 && known(rule.facet, rule.label) && !rules.some(r => same(r, rule))) rules.push(rule)
  }
  const number = (name: string, pattern: RegExp) => pattern.test(params.get(name) ?? '') ? params.get(name)! : ''
  return {
    query: params.get('q') ?? '',
    selection: { filters, year: number('year', /^\d{4}$/), minBuses: number('buses', /^[1-9]\d*$/) },
    rules: params.get('study') === study || isStudy(rules) ? loadStudy : rules,
    sort: Object.keys(sorts).find(label => sorts[label] === params.get('sort')) ?? 'Featured',
    list: params.get('view') === 'list',
  }
}
