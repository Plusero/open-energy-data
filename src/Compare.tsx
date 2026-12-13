import { useState } from 'react'
import { ArrowLeft, Check, Columns3, Download, Plus, X } from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import { comparison, exportTable, fileTypes, maxCompare, type FileType } from './comparison.ts'
import type { Constraints, Rule } from './requirements.ts'

export type Shortlist = { selected: Dataset[]; toggle: (d: Dataset) => void }

export function CompareButton({ d, shortlist }: { d: Dataset; shortlist: Shortlist }) {
  const active = shortlist.selected.includes(d)
  const full = !active && shortlist.selected.length >= maxCompare
  return <button className="compare-button" aria-pressed={active} disabled={full}
    title={full ? 'Remove a dataset to compare another' : undefined}
    aria-label={`Compare ${d.title}`} onClick={() => shortlist.toggle(d)}>
    {active ? <Check size={15} /> : <Plus size={15} />}{active ? 'Selected' : 'Compare'}
  </button>
}

export function Tray({ selected, toggle, clear }: Shortlist & { clear: () => void }) {
  return <aside className="tray" aria-label="Comparison selection">
    <div className="wrap">
      <strong aria-live="polite">{selected.length} of {maxCompare} selected</strong>
      <div className="tray-items">
        {selected.map(d => <button key={d.id} aria-label={`Remove ${d.title}`} onClick={() => toggle(d)}>
          <span>{d.title}</span><X size={14} />
        </button>)}
      </div>
      <button onClick={clear}>Clear</button>
      {selected.length < 2 ? <span className="tray-hint">Select one more</span>
        : <a className="primary" href={`#compare/${selected.map(d => d.id).join(',')}`}><Columns3 size={17} />Compare ({selected.length})</a>}
    </div>
  </aside>
}

export function Compare({ selected, toggle, rules, limits, back }: Shortlist & {
  rules: Rule[]; limits: Constraints; back: () => void
}) {
  const [differences, setDifferences] = useState(false)
  const [format, setFormat] = useState<FileType>('CSV')
  const rows = comparison(selected, rules, limits).filter(row => !differences || row.different)

  function download() {
    const content = exportTable(format, selected.map(d => d.title), rows)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }))
    link.download = 'energy-datasets.' + fileTypes[format]
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return <main className="wrap page comparison" tabIndex={-1}>
    <button className="back" onClick={back}><ArrowLeft size={17} />Back to datasets</button>
    <h1>Compare datasets</h1>
    <p>Highlighted rows differ. Unknown means the catalog has no confirmed value. Unavailable means the source excludes it.</p>
    <div className="compare-tools">
      <label><input type="checkbox" checked={differences} onChange={e => setDifferences(e.target.checked)} />Differences only</label>
      <select aria-label="Export format" value={format} onChange={e => setFormat(e.target.value as FileType)}>
        {Object.keys(fileTypes).map(f => <option key={f}>{f}</option>)}
      </select>
      <button className="primary" onClick={download}><Download size={16}/>Export</button>
    </div>
    <div className="matrix" tabIndex={0} role="region" aria-label="Dataset comparison">
      <table>
        <thead><tr><th scope="col">Property</th>{selected.map(d => <th scope="col" key={d.id}>
          <div><a href={`#dataset/${d.id}`}>{d.title}</a>
            <button aria-label={`Remove ${d.title}`} onClick={() => toggle(d)}><X size={17} /></button>
          </div>
        </th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.label} className={row.different ? 'different' : ''}>
          <th scope="row">{row.label}</th>
          {row.cells.map((cell, i) => <td key={selected[i].id} data-status={cell}>
            {cell.split('\n').map((line, n) => <div key={n}>{line.startsWith('http') ?
              <a href={line} target="_blank" rel="noreferrer">{line}</a> : line}</div>)}
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </main>
}
