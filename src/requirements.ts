import type { Dataset } from '../scripts/catalog.ts'
import { disaggregation, facets, matches, options, values, type Facet, type Filters } from './search.ts'

export type Criterion = { facet: Facet; label: string }
export type Rule = Criterion & { priority: 'Required' | 'Preferred' }
export type Status = 'Available' | 'Unavailable' | 'Unknown' | 'Outside time filter'
export type Constraints = { filters: Filters; year: string; minBuses: string }

export const loadStudy: Rule[] = [
  ...disaggregation.map(label => ({ facet: 'requirements' as const, label, priority: 'Required' as const })),
  ...['PV capacity', 'EV presence', 'Number of residents'].map(label =>
    ({ facet: 'householdMetadata' as const, label, priority: 'Preferred' as const })),
  { facet: 'origins', label: 'Measured', priority: 'Preferred' },
]

export function ruleGroups(data: Dataset[]) {
  const keys: Facet[] = ['requirements', 'householdMetadata', 'origins', 'variables',
    'granularity', 'network', 'voltage', 'topology', 'phases', 'profiles', 'formats', 'access', 'license',
    'category', 'region']
  return keys.map(facet => ({
    facet, title: facet === 'requirements' ? 'Data and evidence' : facets[facet],
    labels: options(data, facet).filter(label => label !== 'Unspecified' && !(facet === 'variables' && label === 'Topology')),
  }))
}

export function same(a: Criterion, b: Criterion) {
  return a.facet === b.facet && a.label === b.label
}

export function status(d: Dataset, { facet, label }: Criterion, limits?: Constraints): Status {
  const available = values(d, facet)
  if (!available.includes(label)) {
    if (d.unavailable?.includes(label) ||
        (facet === 'householdMetadata' && d.unavailable?.includes('Household metadata'))) return 'Unavailable'
    if (available.length && ['access', 'network', 'topology', 'phases'].includes(facet)) return 'Unavailable'
    return 'Unknown'
  }
  if (limits && (limits.year || limits.filters.resolution?.length) &&
      (facet === 'variables' || (facet === 'requirements' && label === 'Household load time series'))) {
    const filter = { [facet]: [label], resolution: limits.filters.resolution }
    if (!matches(d, filter, limits.year, '')) return 'Outside time filter'
  }
  return 'Available'
}

export function evaluate(d: Dataset, rules: Rule[], limits: Constraints) {
  const checks = rules.map(rule => ({ ...rule, status: status(d, rule, limits) }))
  const missing = checks.filter(c => c.priority === 'Required' && c.status !== 'Available')
  const preferred = checks.filter(c => c.priority === 'Preferred')
  const score = preferred.filter(c => c.status === 'Available').length
  return { d, checks, missing, score, total: preferred.length }
}
export type Result = ReturnType<typeof evaluate>

export function rank(candidates: Dataset[], rules: Rule[], limits: Constraints) {
  const results: Result[] = []
  const alternatives: Result[] = []
  for (const d of candidates) {
    const result = evaluate(d, rules, limits)
    if (!result.missing.length) results.push(result)
    else if (result.missing.length === 1 && result.checks.some(c => c.status === 'Available')) {
      alternatives.push(result)
    }
  }
  const byScore = (a: Result, b: Result) => b.score - a.score
  return { results: results.sort(byScore), alternatives: alternatives.sort(byScore) }
}
