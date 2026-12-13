import { useRef, useState } from 'react'
import { Check, ChevronDown, ListChecks, Search, X } from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import { evaluate, same, type Constraints, type Result, type Rule, type ruleGroups } from './requirements.ts'

type Props = {
  groups: ReturnType<typeof ruleGroups>
  candidates: Dataset[]
  limits: Constraints
  rules: Rule[]
  apply: (rules: Rule[]) => void
}

export function Requirements({ groups, candidates, limits, rules, apply }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<Rule[]>([])
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const shown = groups.map(group => ({ ...group, labels: group.labels.filter(label =>
    (group.title + ' ' + label).toLowerCase().includes(query.trim().toLowerCase())) }))
  const count = open ? candidates.filter(d => !evaluate(d, draft, limits).missing.length).length : 0

  return <>
    <button className="study edit-rules" onClick={() => {
      setDraft(rules)
      setQuery('')
      setOpen(true)
      dialog.current?.showModal()
    }}><ListChecks size={17} />Requirements{rules.length > 0 && <span className="badge">{rules.length}</span>}</button>
    <dialog ref={dialog} className="rule-dialog" aria-labelledby="rules-title" onClose={() => setOpen(false)}>
      <div className="rule-head">
        <h2 id="rules-title">Research requirements</h2>
        <button aria-label="Close requirements" onClick={() => dialog.current?.close()}><X size={20} /></button>
        <p>Require every essential item. Each documented preference adds one point. Choose Any to ignore an item.</p>
        <label><Search size={17} /><input type="search" aria-label="Find a requirement" placeholder="Find a requirement…" value={query} onChange={e => setQuery(e.target.value)} /></label>
      </div>
      {open && <div className="rule-body" key={query.trim()}>
        {shown.every(g => !g.labels.length) && <p>No matching requirements.</p>}
        {shown.map(({ facet, title, labels }) => labels.length > 0 && <section key={facet}>
          <h3>{title}</h3>
          {labels.map(label => {
            const criterion = { facet, label }
            const current = draft.find(r => same(r, criterion))?.priority ?? 'Any'
            return <div key={label} className="rule-row">
              <span>{label}</span>
              <div role="group" aria-label={label}>
                {(['Any', 'Preferred', 'Required'] as const).map(priority =>
                  <button key={priority} aria-pressed={current === priority} data-priority={priority}
                    onClick={() => {
                      const rest = draft.filter(r => !same(r, criterion))
                      setDraft(priority === 'Any' ? rest : [...rest, { ...criterion, priority }])
                    }}>{priority}</button>)}
              </div>
            </div>
          })}
        </section>)}
      </div>}
      <div className="rule-actions">
        <button className="text-button" onClick={() => setDraft([])}>Clear all</button>
        <button className="primary" onClick={() => { apply(draft); dialog.current?.close() }}>
          <Check size={16}/>Apply · {count} {count === 1 ? 'match' : 'matches'}
        </button>
      </div>
    </dialog>
  </>
}

export function MatchInfo({ result }: { result: Result }) {
  const { missing, score, total, checks } = result
  if (!checks.length) return null
  return <details className="match-info">
    <summary>
      {missing.length ? <span>{missing[0].label} · {missing[0].status}</span>
        : total ? <span>{score} of {total} preferred</span> : <span>All requirements met</span>}
      <ChevronDown />
    </summary>
    {missing.length > 0 && total > 0 && <strong>{score} of {total} preferred</strong>}
    {(['Required', 'Preferred'] as const).map(priority => {
      const group = checks.filter(c => c.priority === priority)
      return group.length > 0 && <section key={priority}>
        <strong>{priority}</strong>
        {group.map(c => <div key={c.facet + c.label}>
          <span>{c.label}</span><span data-status={c.status}>{c.status}</span>
        </div>)}
      </section>
    })}
  </details>
}
