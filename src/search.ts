import type { Dataset } from '../scripts/catalog.ts'
import { access, categories, regions } from './metadata.ts'

export const facets = {
  requirements: 'Must include',
  householdMetadata: 'Household metadata',
  category: 'Category',
  access: 'Access',
  origins: 'Data origin',
  region: 'Location',
  resolution: 'Sampling interval',
  variables: 'Variables',
  granularity: 'Spatial granularity',
  formats: 'Format',
  license: 'License',
  network: 'Network type',
  voltage: 'Voltage level',
  topology: 'Topology',
  phases: 'Phase representation',
  profiles: 'Load profiles',
}
export type Facet = keyof typeof facets
export type Filters = Partial<Record<Facet, string[]>>
export const facetKeys = Object.keys(facets) as Facet[]
export const disaggregation = ['Household load time series', 'Grid topology', 'Household metadata']

export function requireAll(key: Facet) {
  return key === 'requirements' || key === 'householdMetadata'
}

export function interval(seconds: number) {
  if (seconds <= 0.001) return `${Math.round(0.01 / seconds) / 10} kHz`
  if (seconds < 1) return `${Math.round(1 / seconds)} Hz`
  if (seconds < 60) return `${seconds} sec`
  if (seconds < 3600) return `${seconds / 60} min`
  if (seconds < 86400) return `${seconds / 3600} hr`
  return `${seconds / 86400} day`
}

export function values(d: Dataset, key: Facet): string[] {
  switch (key) {
    case 'requirements': return [
      ...(d.components.some(c => c.householdLoad) ? ['Household load time series'] : []),
      ...(d.components.some(c => c.variables.includes('Topology')) ? ['Grid topology'] : []),
      ...(d.householdMetadata ? ['Household metadata'] : []),
      ...(d.mapping ? ['Network node mapping'] : []),
      ...(d.groundTruth ? ['Ground truth'] : []),
      ...(d.verified ? ['Source checked'] : []),
      ...(d.links.some(l => l.kind === 'doi') ? ['Dataset DOI'] : []),
    ]
    case 'category': return [categories[d.category]]
    case 'region': return [regions[d.region]]
    case 'access': return [access[d.access][0]]
    case 'variables': return d.components.flatMap(c => c.variables)
    case 'resolution': return d.components.flatMap(c => c.seconds?.map(interval) ?? [])
    case 'license':
    case 'network':
    case 'topology':
    case 'phases': return d[key] ? [d[key]] : []
    case 'profiles': return d.profiles ? ['Includes time series'] : []
    default: return d[key] ?? []
  }
}

export function options(data: Dataset[], key: Facet) {
  if (key === 'requirements') return [...new Set([...disaggregation, ...data.flatMap(d => values(d, key))])]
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

// Research vocabulary. A phrase before '>' also finds the phrases after it.
// Phrases in a group without '>' find each other.
const vocabulary = [
  'nilm, non intrusive load monitoring, disaggregation, appliance, submeter, sub metering',
  'smart meter, smart metering, ami, advanced metering infrastructure > smartmeter, household electricity demand measured',
  'residential, domestic, household, home, house, dwelling',
  'consumption, usage, demand',
  'load > demand, consumption',
  'pv, photovoltaic, solar',
  'ev, electric vehicle, electric car',
  'charging, charger, charge point, charging station, evse',
  'heatpump > heat pump',
  'power flow, load flow',
  'opf, optimal power flow',
  'test system, test case, test feeder, test network, benchmark',
  'grid > network',
  'lv, low voltage', 'mv, medium voltage', 'hv, high voltage', 'ehv, extra high voltage',
  'cyber, cyberattack, cybersecurity, cyber security, fdi, fdia > attack, false data injection',
  'pmu, synchrophasor, phasor',
  'outage, blackout, power cut, interruption > failure, fault',
  'irradiance, irradiation, radiation, ghi, insolation',
  'meteorological, meteo, climate > weather',
  'price, pricing, tariff',
  'prediction, predict > forecast',
  'wind turbine, wind farm, wind park > wind',
  'battery, bess, accumulator', 'soc > state of charge', 'v2g > vehicle to grid, bidirectional',
  'natural gas > gas',
  'cost, capex, opex > costs',
  'emission, co2, carbon footprint > emissions, carbon intensity, co₂',
  'hindcast > reanalysis',
  'gnn > graph neural', 'lmp, spot price, wholesale price > prices',
  'geospatial, map, shapefile, geographic, coordinates > gis, spatial, shp',
  'free, open access, no registration > direct download',
  'uk, britain, great britain, england, scotland, british > united kingdom',
  'us, usa, america, american > united states',
  'dutch, holland > netherlands',
  'german > germany', 'belgian, flemish, flanders > belgium', 'swiss > switzerland', 'swedish > sweden',
  'australian > australia', 'french > france', 'eu, european > europe', 'worldwide, international, world > global',
  'brazilian > brazil', 'canadian > canada', 'chinese > china', 'danish > denmark', 'finnish > finland',
  'greek > greece', 'irish > ireland', 'italian > italy', 'korea, korean > south korea', 'norwegian > norway',
  'portuguese > portugal', 'spanish > spain', 'thai > thailand', 'uruguayan > uruguay',
]

// Abbreviations of up to three letters match whole words, so 'ev' does not find 'events'.
type Token = { word: string; exact: boolean }
const tokens = (phrase: string): Token[] => keywords(phrase).map(word => ({ word, exact: word.length <= 3 }))
const groups = vocabulary.map(line => {
  const [from, to = []] = line.split('>').map(side => side.split(',').map(tokens))
  return { from, all: [...from, ...to] }
})
const plural = (typed: string, word: string) => typed === word || typed === word + 's' || typed === word + 'es' ||
  (word.endsWith('y') && typed === word.slice(0, -1) + 'ies')

// A shorter form, so 'forecasting' also finds 'forecast'.
function stem(word: string) {
  for (const [suffix, end] of [['ies', 'y'], ['ing', ''], ['ed', ''], ['es', ''], ['s', '']]) {
    const base = word.slice(0, -suffix.length) + end
    if (word.endsWith(suffix) && base.length >= 4) return base
  }
  return word
}

// Each concept must match. Any of its options may match. The first option is what was typed.
export type Concept = { typed: string; options: Token[][] }

export function parse(query: string): Concept[] {
  const words = keywords(query)
  const concepts: Concept[] = []
  for (let i = 0; i < words.length;) {
    let match: { phrase: Token[]; all: Token[][] } | undefined
    for (const { from, all } of groups) for (const phrase of from) {
      if (phrase.length > (match?.phrase.length ?? 0) && phrase.every((t, j) => words[i + j] && plural(words[i + j], t.word))) {
        match = { phrase, all }
      }
    }
    if (match) {
      const { phrase, all } = match
      concepts.push({ typed: words.slice(i, i + phrase.length).join(' '), options: [phrase, ...all.filter(p => p !== phrase)] })
      i += phrase.length
    } else {
      const word = words[i++]
      const options = [[{ word, exact: false }]]
      if (stem(word) !== word) options.push([{ word: stem(word), exact: false }])
      concepts.push({ typed: word, options })
    }
  }
  return concepts
}

// Words of a dataset, weighted by where they appear.
export type Field = [weight: number, words: string[]]

export function searchIndex(d: Dataset): Field[] {
  return [
    [8, keywords([d.id, d.name, d.title].join(' '))],
    [4, keywords(d.summary)],
    [3, keywords(facetKeys.flatMap(key => values(d, key)).join(' '))],
    [2, keywords(d.description)],
    [1, keywords([
      d.region, d.locationNote, d.license, d.timeZone, d.groundTruth, ...d.components.map(c => c.units),
      ...d.links.map(l => l.label), ...d.links.filter(l => l.kind).map(l => l.url), ...d.links.map(l => new URL(l.url).hostname),
    ].join(' '))],
  ]
}

const found = (words: string[], { word, exact }: Token) =>
  words.some(w => exact ? w === word || w === word + 's' : w.startsWith(word))

// Zero when a concept is missing. Higher when terms appear in the title or summary.
export function relevance(fields: Field[], concepts: Concept[]) {
  if (!concepts.length) return 1
  let total = 0
  for (const { options } of concepts) {
    let best = 0
    options.forEach((option, i) => {
      const weights = option.map(token => Math.max(0, ...fields.filter(([, words]) => found(words, token)).map(([w]) => w)))
      if (weights.every(Boolean)) best = Math.max(best, (i ? 0.8 : 1) * weights.reduce((a, b) => a + b) / weights.length)
    })
    if (!best) return 0
    total += best
  }
  return total
}

// Edit distance, counting a swap of neighbouring letters as one edit.
function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i || j))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[a.length][b.length]
}

// A corrected query for misspelt words, when the correction finds datasets.
export function suggest(query: string, indexes: Field[][]) {
  const counts = new Map<string, number>()
  for (const fields of indexes) for (const word of new Set(fields.flatMap(([w, words]) => w > 1 ? words : []))) {
    counts.set(word, (counts.get(word) ?? 0) + 1)
  }
  const finds = (text: string) => indexes.some(fields => relevance(fields, parse(text)) > 0)
  let changed = false
  const words = keywords(query).map(word => {
    if (word.length < 4 || /\d/.test(word) || finds(word)) return word
    let best = word, score = [word.length > 6 ? 3 : 2, Infinity]
    for (const [candidate, count] of counts) {
      if (Math.abs(candidate.length - word.length) > 2) continue
      const d = distance(word, candidate)
      if (d < score[0] || (d === score[0] && count > score[1])) [best, score] = [candidate, [d, count]]
    }
    changed ||= best !== word
    return best
  })
  const text = words.join(' ')
  return changed && finds(text) ? text : undefined
}

// Datasets sharing the most category, variables, granularity, location and network traits.
export function similar(d: Dataset, data: Dataset[], count = 3) {
  const weights: Partial<Record<Facet, number>> = {
    category: 3, variables: 2, householdMetadata: 1, granularity: 1, region: 1, network: 1, voltage: 1, origins: .5,
  }
  const traits = (x: Dataset) => Object.entries(weights).map(([key, weight]) =>
    [weight, new Set(values(x, key as Facet).filter(v => v !== regions.unknown))] as const)
  const own = traits(d)
  return data.filter(x => x !== d).map(x => ({
    x, score: traits(x).reduce((sum, [weight, set], i) => sum + weight * [...set].filter(v => own[i][1].has(v)).length, 0),
  })).filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, count).map(r => r.x)
}

export function seriesMatches(c: Dataset['components'][number], filters: Filters, year: string) {
  const needLoad = filters.requirements?.includes('Household load time series') && (year || filters.resolution?.length)
  return (!needLoad || c.householdLoad) &&
    (!filters.variables?.length || c.variables.some(name => filters.variables!.includes(name))) &&
    (!filters.resolution?.length || c.seconds?.some(s => filters.resolution!.includes(interval(s)))) &&
    (!year || (c.coverage && c.coverage[0] <= Number(year) && c.coverage[1] >= Number(year)))
}

export function matches(d: Dataset, filters: Filters, year: string, minBuses: string) {
  if (minBuses && !d.buses?.some(n => n >= Number(minBuses))) return false
  for (const key of Object.keys(filters) as Facet[]) {
    if (key === 'variables' || key === 'resolution') continue
    const selected = filters[key]!
    if (!selected.length) continue
    const available = values(d, key)
    if (requireAll(key) ? !selected.every(v => available.includes(v)) : !selected.some(v => available.includes(v))) return false
  }
  return d.components.some(c => seriesMatches(c, filters, year))
}
