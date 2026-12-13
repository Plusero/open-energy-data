import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'
import { access, categories, flag, regions } from '../src/metadata.ts'

const text = z.string().trim().min(1)
const labels = z.array(text).min(1)
const component = z.strictObject({
  variables: labels,
  units: text.optional(),
  householdLoad: z.literal(true).optional(),
  seconds: z.array(z.number().positive()).min(1).optional(),
  coverage: z.tuple([z.int(), z.int()]).refine(([start, end]) => start <= end).optional(),
})

const dataset = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  category: z.enum(Object.keys(categories) as (keyof typeof categories)[]),
  name: text,
  title: text,
  summary: text,
  description: text,
  access: z.enum(Object.keys(access) as (keyof typeof access)[]),
  region: z.enum(Object.keys(regions) as (keyof typeof regions)[]),
  locationNote: text.optional(),
  links: z.array(z.strictObject({
    label: text.optional(),
    url: z.url({ protocol: /^https?$/ }),
    kind: z.enum(['doi', 'publication', 'terms']).optional(),
  })).min(1),
  components: z.array(component).min(1),
  origins: z.array(z.enum(['Measured', 'Synthetic', 'Simulated', 'Derived', 'Forecast', 'Real network', 'Benchmark'])).min(1).optional(),
  granularity: labels.optional(),
  formats: labels.optional(),
  license: text.optional(),
  redistribution: text.optional(),
  verified: z.iso.date().optional(),
  timeZone: text.optional(),
  accuracy: text.optional(),
  missing: text.optional(),
  quality: text.optional(),
  privacy: text.optional(),
  mapping: text.optional(),
  groundTruth: text.optional(),
  scale: z.record(text, z.int().positive()).optional(),
  unavailable: labels.optional(),
  householdMetadata: labels.optional(),
  households: z.int().positive().optional(),
  buses: z.array(z.int().positive()).min(1).optional(),
  voltage: z.array(z.enum(['LV', 'MV', 'HV', 'EHV'])).min(1).optional(),
  network: z.enum(['Distribution', 'Transmission']).optional(),
  topology: z.enum(['Radial', 'Meshed']).optional(),
  phases: z.enum(['Balanced', 'Unbalanced']).optional(),
  profiles: z.literal(true).optional(),
})
export type Dataset = z.infer<typeof dataset>

const entries: Dataset[] = []
const groups = new Map<string, Dataset[]>()
for (const path of globSync('datasets/**/*.yaml').sort()) {
  const group = dirname(path).slice('datasets/'.length)
  const id = basename(path, '.yaml')
  if (entries.some(d => d.id === id)) throw Error(`Duplicate dataset ID: ${id}`)
  const result = dataset.safeParse({
    ...parse(readFileSync(path, 'utf8')), id, category: group.split('/')[0],
  })
  if (!result.success) throw Error(`${path}\n${z.prettifyError(result.error)}`)
  entries.push(result.data)
  if (!groups.has(group)) groups.set(group, [])
  groups.get(group)!.push(result.data)
}

function row(d: Dataset) {
  const location = d.region === 'unknown' ? '—' : `${flag(d.region)} ${d.region}${d.locationNote ? ' ' + d.locationNote : ''}`
  const links = d.links.map(link => `[${link.label ?? link.url}](${link.url})`).join(', ')
  return `| ${d.name} | ${access[d.access][1]} | ${location} | ${links} — ${d.description} |`
}

const readme = readFileSync('README.md', 'utf8')
const updated = readme.replace(/^<!-- datasets:([\w/-]+) -->\n(?:\|.*\n)*/gm, (_, group: string) => {
  const rows = groups.get(group)
  if (!rows) throw Error(`No datasets for README section ${group}`)
  groups.delete(group)
  return [
    `<!-- datasets:${group} -->`,
    '| Name | Availability | Location | Links and description |',
    '| ---- | ------------ | -------- | --------------------- |',
    ...rows.sort((a, b) => a.name.localeCompare(b.name, 'en')).map(row),
    '',
  ].join('\n')
})
if (groups.size) throw Error(`Missing README sections: ${[...groups.keys()].join(', ')}`)
if (updated !== readme) writeFileSync('README.md', updated)
writeFileSync('src/catalog.json', JSON.stringify(entries))
console.log(`Generated catalog and README tables for ${entries.length} resources.`)
