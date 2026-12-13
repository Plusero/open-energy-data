import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft, ArrowUpRight, ChevronDown, Github, LayoutGrid, List, HousePlug, Search, SearchX,
  Moon, SlidersHorizontal, Sun, SunMoon, X,
} from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import catalog from './catalog.json'
import { Card, Detail } from './Dataset.tsx'
import { FilterPanel, chosen, empty, toggle } from './Filters.tsx'
import { matches, parse, relevance, searchIndex, similar, suggest } from './search.ts'
import { Compare, Tray } from './Compare.tsx'
import { maxCompare } from './comparison.ts'
import { Requirements } from './Requirements.tsx'
import { loadStudy, rank, ruleGroups, type Constraints, type Rule } from './requirements.ts'
import { fromSearch, isStudy, toSearch } from './url.ts'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/newsreader'
import './style.css'

const github = 'https://github.com/Plusero/open-energy-data'
const featured = [
  'low-carbon-london', 'smart-ds', 'entsoe', 'lianderpower', 'heapo', 'knmi',
  'iowa', 'pawp', 'liander-storm', 'ausgrid', 'stedin-cables', 'opsd',
]
const featuredRank = (d: Dataset) => featured.includes(d.id) ? featured.indexOf(d.id) : featured.length
const alphabetical = (a: Dataset, b: Dataset) => a.title.localeCompare(b.title, 'en')
const data = (catalog as Dataset[]).sort((a, b) => featuredRank(a) - featuredRank(b) || alphabetical(a, b))
const index = new Map(data.map(d => [d.id, searchIndex(d)]))
const indexes = [...index.values()]
const initial = fromSearch(location.search, data)
const examples = ['smart meter', 'NILM', 'power flow', 'EV charging', 'weather', 'outages']
const pageSize = 12
const groups = ruleGroups(data)
function compared(hash: string) {
  if (!hash.startsWith('#compare/')) return []
  const ids = [...new Set(hash.slice(9).split(','))]
  return ids.flatMap(id => data.filter(d => d.id === id)).slice(0, maxCompare)
}

function ThemePicker() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? '')
  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : SunMoon

  function choose(value: string) {
    document.documentElement.dataset.theme = value
    setTheme(value)
    try {
      localStorage.setItem('open-energy-data-theme', value)
    } catch {
      // The selection still applies to this page when storage is blocked.
    }
  }

  return <label className="theme" title="Color scheme">
    <Icon size={18} />
    <select aria-label="Color scheme" value={theme} onChange={e => choose(e.target.value)}>
      <option value="">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
    <ChevronDown size={15} />
  </label>
}

function App() {
  const [route, setRoute] = useState(location.hash)
  const [query, setQuery] = useState(initial.query)
  const [selection, setSelection] = useState<Constraints>(initial.selection)
  const [rules, setRules] = useState<Rule[]>(initial.rules)
  const [selectedData, setSelectedData] = useState(() => compared(location.hash))
  const [showAllAlternatives, setShowAllAlternatives] = useState(false)
  const [sort, setSort] = useState(initial.sort)
  const [list, setList] = useState(initial.list)
  const [limit, setLimit] = useState(pageSize)
  const search = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<number | null>(null)
  const detail = data.find(d => route === '#dataset/' + d.id)
  const about = route === '#about'
  const comparing = route.startsWith('#compare/') && selectedData.length >= 2
  const explore = !detail && !about && !comparing

  useEffect(() => {
    const navigate = () => {
      setRoute(location.hash)
      if (location.hash.startsWith('#compare/')) setSelectedData(compared(location.hash))
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    document.title = `${detail?.title ?? (about ? 'About' : comparing ? 'Compare datasets' : 'Explore datasets')} · Open Energy Data`
    if (explore) {
      if (scroll.current !== null) window.scrollTo(0, scroll.current)
      scroll.current = null
    } else {
      window.scrollTo(0, 0)
      document.querySelector('main')?.focus({ preventScroll: true })
    }
    function shortcut(e: KeyboardEvent) {
      if (e.key === '/' && explore && !document.querySelector('dialog[open]') && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        search.current?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [route])

  useEffect(() => {
    const search = toSearch({ query, selection, rules, sort, list })
    if (search !== location.search) history.replaceState(history.state, '', location.pathname + search + location.hash)
  }, [query, selection, rules, sort, list])

  function searchFor(text: string) {
    setQuery(text)
    setLimit(pageSize)
  }
  function change(next: Constraints) {
    setSelection(next)
    setLimit(pageSize)
    setShowAllAlternatives(false)
  }
  function applyRules(next: Rule[]) {
    setRules(isStudy(next) ? loadStudy : next)
    setSort('Featured')
    setLimit(pageSize)
    setShowAllAlternatives(false)
  }
  function reset() {
    change(empty)
    applyRules([])
  }
  function toggleDataset(d: Dataset) {
    const next = selectedData.includes(d) ? selectedData.filter(x => x !== d) : [...selectedData, d]
    setSelectedData(next)
    if (comparing) {
      if (next.length < 2) back()
      else history.replaceState(null, '', '#compare/' + next.map(x => x.id).join(','))
    }
  }
  const shortlist = { selected: selectedData, toggle: toggleDataset }
  function back() {
    location.hash = ''
  }

  const concepts = parse(query)
  const scores = new Map(data.map(d => [d, relevance(index.get(d.id)!, concepts)]))
  const searched = data.filter(d => scores.get(d)! > 0).sort((a, b) => scores.get(b)! - scores.get(a)!)
  const suggestion = query.trim() && !searched.length ? suggest(query, indexes) : undefined
  const { filters, year, minBuses } = selection
  const studyActive = rules === loadStudy
  const candidates = searched.filter(d => matches(d, filters, year, minBuses))
  const { results, alternatives } = rank(candidates, rules, selection)
  if (sort === 'Name A–Z') results.sort((a, b) => alphabetical(a.d, b.d))
  if (sort === 'Name Z–A') results.sort((a, b) => alphabetical(b.d, a.d))
  const selected = chosen(selection)
  const panel = { data, searched, selection, change, rules, applyRules, reset }
  const comparedCount = selectedData.length
  const matchingRules = rules.length > 0
  const filterCount = selected.length + rules.length
  const close = () => dialog.current?.close()
  const datasets = (n: number) => `${n} ${n === 1 ? 'dataset' : 'datasets'}`
  const count = datasets(results.length)

  return <div className={comparedCount && !comparing ? 'has-tray' : undefined} onClick={e => {
    if (explore && (e.target as HTMLElement).closest('a[href^="#"]')) scroll.current = window.scrollY
  }}>
    <header>
      <nav className="wrap">
        <a className="brand" href="#">Open Energy Data</a>
        <a className={!about ? 'current' : ''} href="#">Datasets</a>
        <a className={about ? 'current' : ''} href="#about">About</a>
        <ThemePicker />
        <a href={github} target="_blank" rel="noreferrer" className="github" aria-label="GitHub">
          <Github size={18} /><span>GitHub</span><ArrowUpRight size={15} />
        </a>
      </nav>
    </header>
    {comparing ? <Compare {...shortlist} rules={rules} limits={selection} back={back} /> : about ? <main tabIndex={-1} className="wrap page about">
      <button className="back" onClick={back}><ArrowLeft size={17} />Back to datasets</button>
      <h1>About Open Energy Data</h1>
      <p>Open Energy Data is a community catalog of {data.length} energy datasets, network models, and data portals. It links to the original providers, who host the data and set the terms of use.</p>
      <h2>Finding a dataset</h2>
      <p>Search by name, provider, variable or topic. Search also recognizes common research terms and abbreviations, such as NILM, smart meter, PV, EV and OPF, and suggests corrections for misspelt words. Results that mention your words in the title or summary come first. Must include and Household metadata require every checked item. Other filters match any option within a group. Different filters work together.</p>
      <p>Load disaggregation requires household loads, grid topology and household metadata. It prefers measured data, PV capacity, EV presence and resident counts. Edit Requirements to change these priorities. Each documented preference is worth one point. Alternatives fall short on one required item. Metadata may describe simulated households or cover only a subset of homes.</p>
      <p>Coverage shows calendar years represented in the data. Sampling intervals describe the observations, independently of how often the provider publishes updates. If a value is undocumented, that entry won’t appear when you filter on it.</p>
      <p>The address bar keeps your search, filters, requirements and sort order. Bookmark it or send it to a colleague to share the same view.</p>
      <p>Use Compare to select up to four datasets. The table highlights differences and exports the visible rows. Unknown indicates insufficient evidence. Unavailable indicates a documented exclusion. Metadata check dates refer to the most recent check of source documentation.</p>
      <h2>Contribute</h2>
      <p>Found a missing resource or an outdated entry? <a href={github + '/issues/new'}>Suggest a change on GitHub</a> or <a href={github + '#contributing'}>edit the catalog</a>.</p>
    </main> : detail ? <Detail d={detail} back={back} shortlist={shortlist} similar={similar(detail, data)} /> :
    <main>
      <section className="hero">
        <div className="wrap">
          <h1>Energy data explorer</h1>
          <p>Find datasets, network models, and data portals for energy research.</p>
          <div className="search">
            <Search size={22} />
            <input ref={search} type="search" value={query} aria-label="Search datasets"
              placeholder="Search topics, variables, places…"
              onChange={e => searchFor(e.target.value)} onKeyDown={e => e.key === 'Escape' && searchFor('')} />
            {query ? <button aria-label="Clear search" onClick={() => { searchFor(''); search.current?.focus() }}><X size={20} /></button> : <kbd>/</kbd>}
          </div>
          <div className="examples"><span>Try</span>{examples.map(text =>
            <button key={text} aria-pressed={query === text} onClick={() => searchFor(query === text ? '' : text)}>{text}</button>)}
          </div>
        </div>
      </section>
      <div className="wrap explorer">
        <aside className="desktop"><FilterPanel {...panel} /></aside>
        <section className="results">
          <div className="toolbar">
            <h2 aria-live="polite">{count}</h2>
            <Requirements groups={groups} candidates={candidates} limits={selection} rules={rules} apply={applyRules} />
            <button className="study shortcut" aria-pressed={studyActive} onClick={() => {
              setQuery('')
              change(empty)
              applyRules(studyActive ? [] : loadStudy)
            }}>
              <HousePlug size={17} />Load disaggregation
            </button>
            <button className="mobile-filter" onClick={() => dialog.current?.showModal()}>
              <SlidersHorizontal size={16} /> Filters{filterCount ? ` (${filterCount})` : ''}
            </button>
            <label className="sort">
              <span>Sort by</span>
              <select aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value)}>
                <option value="Featured">{matchingRules || concepts.length ? 'Best match' : 'Featured'}</option><option>Name A–Z</option><option>Name Z–A</option>
              </select>
              <ChevronDown size={16} />
            </label>
            {results.length > 1 && <div className="views">
              <button aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}><LayoutGrid /></button>
              <button aria-label="List view" aria-pressed={list} onClick={() => setList(true)}><List /></button>
            </div>}
          </div>
          {matchingRules && <div className="rule-summary">
            {(['Required', 'Preferred'] as const).map(priority => {
              const active = rules.filter(r => r.priority === priority)
              return active.length > 0 && <div className="selected" data-priority={priority} key={priority}>
                <strong>{priority}</strong>
                {active.map(rule => <button key={rule.facet + rule.label}
                  aria-label={`Remove ${priority.toLowerCase()} ${rule.label}`}
                  onClick={() => applyRules(rules.filter(r => r !== rule))}>{rule.label}<X size={13} /></button>)}
              </div>
            })}
          </div>}
          {selected.length > 0 && <div className="selected">
            {selected.map(({ key, label }) => <button key={key + label} onClick={() => change(
              key === 'year' || key === 'minBuses' ? { ...selection, [key]: '' } : toggle(selection, key, label)
            )}>{label}<X size={14} /></button>)}
          </div>}
          {results.length === 0 && <div className="no-results">
            <SearchX size={32} />
            {searched.length ? <>
              <h3>No dataset meets every filter</h3>
              <p>{alternatives.length ? 'See close alternatives below, or change a required item to Preferred.'
                : <>Without them, {query.trim() ? <>“{query.trim()}” finds</> : 'the catalog has'} {datasets(searched.length)}.</>}</p>
              <button className="primary" onClick={reset}>{rules.length ? 'Remove filters and requirements' : 'Remove filters'}</button>
            </> : <>
              <h3>No datasets match “{query.trim()}”</h3>
              <p>{suggestion ? <>Did you mean <button className="suggestion" onClick={() => searchFor(suggestion)}>{suggestion}</button>?</>
                : 'Try fewer or broader words, or one of the example searches.'}</p>
              <button className="primary" onClick={() => { searchFor(''); search.current?.focus() }}>Clear search</button>
            </>}
            <p className="contribute">Know a dataset that belongs here? <a href={github + '/issues/new'} target="_blank" rel="noreferrer">Suggest it on GitHub</a></p>
          </div>}
          <div className={list || (matchingRules && results.length === 1) ? 'cards list' : 'cards'}>
            {results.slice(0, limit).map(result => <Card key={result.d.id} result={result} shortlist={shortlist} limits={selection} />)}
          </div>
          {limit < results.length && <button className="more" onClick={() => setLimit(limit + pageSize)}>Show more datasets<ChevronDown size={18} /></button>}
          {alternatives.length > 0 && <section className="alternatives">
            <h2>Close alternatives ({alternatives.length})</h2>
            <p>Each falls short on one required item. Expand the match details to see which preferences are documented.</p>
            <div className={list ? 'cards list' : 'cards'}>
              {alternatives.slice(0, showAllAlternatives ? undefined : 3).map(result =>
                <Card key={result.d.id} result={result} shortlist={shortlist} limits={selection} />)}
            </div>
            {alternatives.length > 3 && <button className="more" onClick={() => setShowAllAlternatives(!showAllAlternatives)}>
              {showAllAlternatives ? 'Show fewer alternatives' : 'Show all alternatives'}
            </button>}
          </section>}
        </section>
      </div>
      <dialog ref={dialog} aria-label="Filter datasets">
        <FilterPanel {...panel} close={close} />
        <div className="apply"><button className="primary" onClick={close}>Show {count}</button></div>
      </dialog>
    </main>}
    {comparedCount > 0 && !comparing && <Tray {...shortlist} clear={() => setSelectedData([])} />}
    <footer><div className="wrap">Open Energy Data<a href={github} target="_blank" rel="noreferrer">Contribute on GitHub <ArrowUpRight size={15} /></a></div></footer>
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
