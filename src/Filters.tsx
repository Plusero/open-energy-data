import { ChevronDown, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import { facetKeys, facets, matches, options, requireAll, type Facet, type Filters } from './search.ts'

export type Selection = { filters: Filters; year: string; minBuses: string }
export const empty: Selection = { filters: {}, year: '', minBuses: '' }

export function chosen({ filters, year, minBuses }: Selection) {
  return [
    ...facetKeys.flatMap(key => (filters[key] ?? []).map(label => ({ key, label }))),
    ...(year ? [{ key: 'year' as const, label: `Year: ${year}` }] : []),
    ...(minBuses ? [{ key: 'minBuses' as const, label: `≥ ${minBuses} buses` }] : []),
  ]
}

export function toggle(selection: Selection, key: Facet, value: string) {
  const values = selection.filters[key] ?? []
  const next = values.includes(value) ? values.filter(v => v !== value) : [...values, value]
  return { ...selection, filters: { ...selection.filters, [key]: next } }
}

type Props = {
  data: Dataset[]
  searched: Dataset[]
  selection: Selection
  change: (next: Selection) => void
  close?: () => void
}

export function FilterPanel({ data, searched, selection, change, close }: Props) {
  const { filters, year, minBuses } = selection
  const years = data.flatMap(d => d.components.flatMap(c => {
    if (!c.coverage) return []
    const [first, last] = c.coverage
    return Array.from({ length: last - first + 1 }, (_, i) => first + i)
  }))
  function group(key: Facet) {
    const labels = options(data, key)
    const active = filters[key] ?? []
    const showFields = key === 'householdMetadata' && filters.requirements?.includes('Household metadata')
    return <details key={key} open={showFields || ['category', 'access', 'origins'].includes(key) || active.length > 0}>
      <summary>{facets[key]}{active.length > 0 && <span className="badge">{active.length}</span>}<ChevronDown /></summary>
      {key === 'householdMetadata' && <p className="match-note">Require every selected field.</p>}
      <div className="choices">
        {labels.map(label => {
          const checked = active.includes(label)
          const choices = requireAll(key) ? (checked ? active : [...active, label]) : [label]
          const candidate = { ...filters, [key]: choices }
          const count = searched.filter(d => matches(d, candidate, year, minBuses)).length
          return <label key={label}>
            <input type="checkbox" checked={checked} disabled={!checked && !count}
              onChange={() => change(toggle(selection, key, label))} />
            {label}<span>{count}</span>
          </label>
        })}
      </div>
    </details>
  }

  return <>
    <div className="filter-title">
      <SlidersHorizontal size={19} /><h2>Filters</h2>
      <button className="text-button" disabled={!chosen(selection).length} onClick={() => change(empty)}>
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
    <details open={!!minBuses}>
      <summary>Network size<ChevronDown /></summary>
      <label className="number">Minimum buses
        <input type="number" min="1" value={minBuses} placeholder="Any"
          onChange={e => change({ ...selection, minBuses: e.target.value })} />
      </label>
    </details>
    <p className="hint">Filters use documented values only. Counts show matches with your other filters applied.</p>
  </>
}
