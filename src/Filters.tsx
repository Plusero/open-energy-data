import { ChevronDown, RotateCcw, SlidersHorizontal, Star, X } from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import { facetKeys, facets, matches, options, requireAll, type Facet } from './search.ts'
import { same, status, type Constraints, type Rule } from './requirements.ts'

export const empty: Constraints = { filters: {}, year: '', minBuses: '' }

export function chosen({ filters, year, minBuses }: Constraints) {
  return [
    ...facetKeys.flatMap(key => (filters[key] ?? []).map(label => ({ key, label }))),
    ...(year ? [{ key: 'year' as const, label: `Year: ${year}` }] : []),
    ...(minBuses ? [{ key: 'minBuses' as const, label: `≥ ${minBuses} buses` }] : []),
  ]
}

export function toggle(selection: Constraints, key: Facet, value: string) {
  const values = selection.filters[key] ?? []
  const next = values.includes(value) ? values.filter(v => v !== value) : [...values, value]
  return { ...selection, filters: { ...selection.filters, [key]: next } }
}

type Props = {
  data: Dataset[]
  searched: Dataset[]
  rules: Rule[]
  applyRules: (rules: Rule[]) => void
  reset: () => void
  selection: Constraints
  change: (next: Constraints) => void
  close?: () => void
}

export function FilterPanel({ data, searched, selection, change, close, rules, applyRules, reset }: Props) {
  const { filters, year, minBuses } = selection
  const required = rules.filter(r => r.priority === 'Required')
  const years = data.flatMap(d => d.components.flatMap(c => {
    if (!c.coverage) return []
    const [first, last] = c.coverage
    return Array.from({ length: last - first + 1 }, (_, i) => first + i)
  }))
  function group(key: Facet) {
    const labels = options(data, key)
    const isRule = requireAll(key)
    const active = isRule ? required.filter(r => r.facet === key).map(r => r.label) : filters[key] ?? []
    const showFields = key === 'householdMetadata' && required.some(r => r.label === 'Household metadata')
    const counts = labels.map(label => {
      const criterion = { facet: key, label }
      const candidate = isRule ? filters : { ...filters, [key]: [label] }
      const limits = { filters: candidate, year, minBuses }
      return searched.filter(d => matches(d, candidate, year, minBuses) &&
        (!isRule || status(d, criterion, limits) === 'Available') &&
        required.every(r => status(d, r, limits) === 'Available')).length
    })
    // A group with no matching option cannot narrow the results.
    if (!active.length && counts.every(n => !n)) return null
    return <details key={key} open={showFields || ['category', 'access', 'origins'].includes(key) || active.length > 0}>
      <summary>{facets[key]}{active.length > 0 && <span className="badge">{active.length}</span>}<ChevronDown /></summary>
      {key === 'householdMetadata' && <p className="match-note">Require every selected field.</p>}
      <div className="choices">
        {labels.map((label, i) => {
          const checked = active.includes(label)
          const criterion = { facet: key, label }
          const preferred = isRule && rules.some(r => same(r, criterion) && r.priority === 'Preferred')
          const count = counts[i]
          function select() {
            if (!isRule) return change(toggle(selection, key, label))
            const rest = rules.filter(r => !same(r, criterion))
            applyRules(checked ? rest : [...rest, { ...criterion, priority: 'Required' }])
          }
          return <label key={label}>
            <input type="checkbox" checked={checked} disabled={!checked && !count}
              onChange={select} />
            {label}{preferred && <Star size={13} aria-label="Preferred" />}<span>{count}</span>
          </label>
        })}
      </div>
    </details>
  }

  return <>
    <div className="filter-title">
      <SlidersHorizontal size={19} /><h2>Filters</h2>
      <button className="text-button" disabled={!chosen(selection).length && !rules.length} onClick={reset}>
        <RotateCcw size={14} />Reset
      </button>
      {close && <button className="icon" aria-label="Close filters" onClick={close}><X /></button>}
    </div>
    {facetKeys.slice(0, facetKeys.indexOf('variables')).map(group)}
    <details open={!!year}>
      <summary>Year covered<ChevronDown /></summary>
      <select aria-label="Year covered" value={year} onChange={e => change({ ...selection, year: e.target.value })}>
        <option value="">Any year</option>
        {[...new Set(years)].sort((a, b) => b - a).map(y => <option key={y}>{y}</option>)}
      </select>
    </details>
    {facetKeys.slice(facetKeys.indexOf('variables')).map(group)}
    {(minBuses || searched.some(d => d.buses && matches(d, filters, year, ''))) && <details open={!!minBuses}>
      <summary>Network size<ChevronDown /></summary>
      <label className="number">Minimum buses
        <input type="number" min="1" value={minBuses} placeholder="Any"
          onChange={e => change({ ...selection, minBuses: e.target.value })} />
      </label>
    </details>}
    <p className="hint">Filters use documented values only. Counts show matches with your other filters applied. Groups without a matching option are hidden.</p>
  </>
}
