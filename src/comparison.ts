import type { Dataset } from '../scripts/catalog.ts'
import { access, categories, regions } from './metadata.ts'
import { interval } from './search.ts'
import { evaluate, status, type Constraints, type Rule } from './requirements.ts'

export const maxCompare = 4

function reuse(d: Dataset) {
  if (d.redistribution) return d.redistribution
  if (d.license === 'CC BY 4.0') return 'Credit the source, link the license and indicate changes.'
}

export function facts(d: Dataset): Record<string, string | undefined> {
  const scale = Object.entries(d.scale ?? {}).map(([key, n]) => `${key} · ${n.toLocaleString('en')}`)
  return {
    'Location': d.region === 'unknown' ? undefined : regions[d.region],
    'Data origin': d.origins?.join(', '),
    'Granularity': d.granularity?.join(', '),
    'Formats': d.formats?.join(', '),
    'Households': d.households?.toLocaleString('en'),
    'Household metadata': d.householdMetadata?.join(', ') ?? (d.unavailable?.includes('Household metadata') ? 'Unavailable' : undefined),
    'Scale': scale.join('\n') || undefined,
    'Buses': d.buses?.map(n => n.toLocaleString('en')).join(' / '),
    'Network type': d.network,
    'Voltage level': d.voltage?.join(', '),
    'Network layout': d.topology,
    'Phases': d.phases,
    'Node mapping': d.mapping,
    'Time zone': d.timeZone,
    'Measurement accuracy': d.accuracy,
    'Missing data': d.missing,
    'Data quality': d.quality,
    'Privacy and geography': d.privacy,
    'Ground truth': d.groundTruth,
    'License': d.license,
    'Redistribution': reuse(d),
    'Metadata checked': d.verified,
  }
}

function series(d: Dataset, field: 'seconds' | 'coverage' | 'units') {
  return d.components.flatMap(c => {
    const value = field === 'seconds' ? c.seconds?.map(interval).join(', ')
      : field === 'coverage' ? (c.coverage && [...new Set(c.coverage)].join('–')) : c.units
    if (!value) return []
    return [d.components.length === 1 ? value : `${c.variables.join(', ')} · ${value}`]
  }).join('\n')
}

function column(d: Dataset, rules: Rule[], limits: Constraints) {
  const fields: Record<string, string | undefined> = {}
  const { checks, missing, score, total } = evaluate(d, rules, limits)
  const required = checks.length - total
  if (required) fields['Requirements met'] = `${required - missing.length} of ${required}`
  if (total) fields['Preferences met'] = `${score} of ${total}`
  for (const check of checks) fields[`${check.priority} · ${check.label}`] = check.status
  return {
    ...fields,
    'Category': categories[d.category],
    'Access': access[d.access][1].replace(/[✓📝🔒] ?/gu, ''),
    'Variables': d.components.map(c => c.variables.join(', ')).join('\n'),
    'Sampling interval': series(d, 'seconds'),
    'Coverage': series(d, 'coverage'),
    'Units': series(d, 'units'),
    'Household load time series': status(d, { facet: 'requirements', label: 'Household load time series' }),
    'Grid topology': status(d, { facet: 'requirements', label: 'Grid topology' }),
    ...Object.fromEntries(['PV capacity', 'EV presence', 'Number of residents'].map(label =>
      [label, status(d, { facet: 'householdMetadata', label })])),
    ...facts(d),
    'Dataset DOI': d.links.find(l => l.kind === 'doi')?.url,
    'Publications': d.links.filter(l => l.kind === 'publication').map(l => l.url).join('\n'),
    'Source': (d.links.find(l => l.label === 'open archive') ?? d.links[0]).url,
  }
}

export function comparison(data: Dataset[], rules: Rule[], limits: Constraints) {
  const columns: Record<string, string | undefined>[] = data.map(d => column(d, rules, limits))
  const labels = Object.keys(columns[0]).filter(label => !rules.some(rule =>
    rule.label === label && ['Household load time series', 'Grid topology', 'PV capacity', 'EV presence', 'Number of residents'].includes(label)))
  return labels.map(label => {
    const cells = columns.map(c => c[label] || 'Unknown')
    return { label, cells, different: new Set(cells).size > 1 }
  })
}

export const fileTypes = { CSV: 'csv', Markdown: 'md', LaTeX: 'tex' }
export type FileType = keyof typeof fileTypes

function tex(text: string) {
  const escapes: Record<string, string> = {
    '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}',
    '²': '\\textsuperscript{2}', '³': '\\textsuperscript{3}', '°': '\\textdegree{}',
  }
  return text.replace(/[\\#$%&_{}~^²³°]/g, c => escapes[c] ?? '\\' + c).replace(/\n/g, '\\newline ')
}

export function exportTable(format: FileType, names: string[], rows: ReturnType<typeof comparison>) {
  const matrix = [['Property', ...names], ...rows.map(r => [r.label, ...r.cells])]
  if (format === 'CSV') {
    return matrix.map(row => row.map(c => '"' + c.replaceAll('"', '""') + '"').join(',')).join('\r\n')
  }
  if (format === 'Markdown') {
    matrix.splice(1, 0, matrix[0].map(() => '---'))
    return matrix.map(row => '| ' + row.map(c => c.replaceAll('|', '\\|').replaceAll('\n', '<br>')).join(' | ') + ' |').join('\n')
  }
  const lines = matrix.map(row => row.map(c => c.split('\n').map(line =>
    /^https?:\/\/[^{}\\]+$/.test(line) ? `\\url{${line}}` : tex(line)
  ).join('\\newline ')).join(' & ') + ' \\\\ \\hline')
  return [
    '\\documentclass{article}', '\\usepackage[landscape,margin=15mm]{geometry}',
    '\\usepackage[T1]{fontenc}', '\\usepackage{longtable,array,xurl}',
    '\\begin{document}', '\\footnotesize',
    `\\begin{longtable}{*{${matrix[0].length}}{>{\\raggedright\\arraybackslash}p{\\dimexpr\\linewidth/${matrix[0].length}-2\\tabcolsep\\relax}}}`,
    lines[0], '\\endhead', ...lines.slice(1), '\\end{longtable}', '\\end{document}',
  ].join('\n')
}
