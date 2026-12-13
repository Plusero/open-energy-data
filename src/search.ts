import type { Dataset } from '../scripts/catalog.ts'
import { access, categories, regions } from './metadata.ts'

export const facets = {
  category: 'Category',
  access: 'Access',
  origins: 'Data origin',
  region: 'Location',
  resolution: 'Sampling interval',
  variables: 'Variables',
  granularity: 'Spatial granularity',
  formats: 'Format',
  network: 'Network type',
  voltage: 'Voltage level',
  topology: 'Topology',
  phases: 'Phase representation',
  profiles: 'Load profiles',
}
export type Facet = keyof typeof facets
export type Filters = Partial<Record<Facet, string[]>>
export const facetKeys = Object.keys(facets) as Facet[]

export function interval(seconds: number) {
  if (seconds < 1) return `${Math.round(1 / seconds)} Hz`
  if (seconds < 60) return `${seconds} sec`
  if (seconds < 3600) return `${seconds / 60} min`
  if (seconds < 86400) return `${seconds / 3600} hr`
  return `${seconds / 86400} day`
}

export function values(d: Dataset, key: Facet): string[] {
  switch (key) {
    case 'category': return [categories[d.category]]
    case 'region': return [regions[d.region]]
    case 'access': return [access[d.access][0]]
    case 'variables': return d.components.flatMap(c => c.variables)
    case 'resolution': return d.components.flatMap(c => c.seconds?.map(interval) ?? [])
    case 'network':
    case 'topology':
    case 'phases': return d[key] ? [d[key]] : []
    case 'profiles': return d.profiles ? ['Includes time series'] : []
    default: return d[key] ?? []
  }
}

export function options(data: Dataset[], key: Facet) {
  if (key === 'category') return Object.values(categories)
  if (key === 'resolution') {
    const seconds = data.flatMap(d => d.components.flatMap(c => c.seconds ?? []))
    return [...new Set(seconds)].sort((a, b) => a - b).map(interval)
  }
  return [...new Set(data.flatMap(d => values(d, key)))].sort()
}

export function keywords(text: string) {
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
}

export function searchText(d: Dataset) {
  return keywords([
    d.id, d.name, d.title, d.summary, d.description, d.region, d.license,
    ...facetKeys.flatMap(key => values(d, key)), ...d.links.map(l => new URL(l.url).hostname),
  ].join(' '))
}

export function hasTerms(words: string[], terms: string[]) {
  return terms.every(term => words.some(word => word.startsWith(term)))
}

export function matches(d: Dataset, filters: Filters, year: string, minBuses: string) {
  if (minBuses && !d.buses?.some(n => n >= Number(minBuses))) return false
  for (const key of Object.keys(filters) as Facet[]) {
    if (key === 'variables' || key === 'resolution') continue
    const selected = filters[key]!
    if (selected.length && !values(d, key).some(value => selected.includes(value))) return false
  }
  // An interval or time range only applies to the variables in that component.
  return d.components.some(c =>
    (!filters.variables?.length || c.variables.some(name => filters.variables!.includes(name))) &&
    (!filters.resolution?.length || c.seconds?.some(s => filters.resolution!.includes(interval(s)))) &&
    (!year || (c.coverage && c.coverage[0] <= Number(year) && c.coverage[1] >= Number(year)))
  )
}
