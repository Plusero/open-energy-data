import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft, ArrowUpRight, ChevronDown, Github, LayoutGrid, List, ListChecks, Search, SearchX,
  Moon, SlidersHorizontal, Sun, SunMoon, X,
} from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import catalog from './catalog.json'
import { Card, Detail } from './Dataset.tsx'
import { FilterPanel, chosen, empty, toggle, type Selection } from './Filters.tsx'
import { disaggregation, hasTerms, keywords, matches, searchText } from './search.ts'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/newsreader'
import './style.css'

const github = 'https://github.com/Plusero/open-energy-data'
const featured = [
  'low-carbon-london', 'smart-ds', 'entsoe', 'lianderpower', 'heapo', 'knmi',
  'iowa', 'pawp', 'liander-storm', 'ausgrid', 'stedin-cables', 'opsd',
]
const rank = (d: Dataset) => featured.includes(d.id) ? featured.indexOf(d.id) : featured.length
const alphabetical = (a: Dataset, b: Dataset) => a.title.localeCompare(b.title, 'en')
const data = (catalog as Dataset[]).sort((a, b) => rank(a) - rank(b) || alphabetical(a, b))
const index = new Map(data.map(d => [d.id, searchText(d)]))
const pageSize = 12
const study = { ...empty, filters: { requirements: disaggregation } }
const studyUrl = '?study=load-disaggregation'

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
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<Selection>(location.search === studyUrl ? study : empty)
  const [sort, setSort] = useState('Featured')
  const [list, setList] = useState(false)
  const [limit, setLimit] = useState(pageSize)
  const search = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<number | null>(null)
  const detail = data.find(d => route === '#dataset/' + d.id)
  const about = route === '#about'
  const explore = !detail && !about

  useEffect(() => {
    const navigate = () => setRoute(location.hash)
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useEffect(() => {
    document.title = `${detail?.title ?? (about ? 'About' : 'Explore datasets')} · Open Energy Data`
    if (explore) {
      if (scroll.current !== null) window.scrollTo(0, scroll.current)
      scroll.current = null
    } else {
      window.scrollTo(0, 0)
      document.querySelector('main')?.focus({ preventScroll: true })
    }
    function shortcut(e: KeyboardEvent) {
      if (e.key === '/' && explore && !dialog.current?.open && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault()
        search.current?.focus()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [route])

  function change(next: Selection) {
    const active = disaggregation.every(r => next.filters.requirements?.includes(r))
    if (active !== (location.search === studyUrl)) {
      history.replaceState(null, '', location.pathname + (active ? studyUrl : '') + location.hash)
    }
    setSelection(next)
    setLimit(pageSize)
  }
  function back() {
    location.hash = ''
  }

  const terms = keywords(query)
  const searched = data.filter(d => hasTerms(index.get(d.id)!, terms))
  const { filters, year, minBuses } = selection
  const studyActive = disaggregation.every(r => filters.requirements?.includes(r))
  const results = searched.filter(d => matches(d, filters, year, minBuses))
  const alternatives = studyActive ? searched.filter(d => !results.includes(d) && matches(d, {
    ...filters,
    requirements: disaggregation.filter(r => r !== 'Grid topology'),
    householdMetadata: [...(filters.householdMetadata ?? []), 'PV capacity', 'EV presence', 'Number of residents'],
  }, year, minBuses)) : []
  if (sort === 'Name A–Z') results.sort(alphabetical)
  if (sort === 'Name Z–A') results.sort((a, b) => alphabetical(b, a))
  const selected = chosen(selection)
  const panel = { data, searched, selection, change }
  const close = () => dialog.current?.close()
  const count = `${results.length} ${results.length === 1 ? 'dataset' : 'datasets'}`

  return <div onClick={e => {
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
    {about ? <main tabIndex={-1} className="wrap page about">
      <button className="back" onClick={back}><ArrowLeft size={17} />Back to datasets</button>
      <h1>About Open Energy Data</h1>
      <p>Open Energy Data is a community catalog of {data.length} energy datasets, network models, and data portals. It links to the original providers, who host the data and set the terms of use.</p>
      <h2>Finding a dataset</h2>
      <p>Search by name, provider, or topic. Must include and Household metadata require every checked item. Other filters match any option within a group. Different filters work together.</p>
      <p>Load disaggregation selects household load time series, grid topology and linked household metadata. Pick individual fields to narrow the results. Metadata may describe simulated households or cover only a subset of homes.</p>
      <p>Coverage shows calendar years represented in the data. Sampling intervals describe the observations, independently of how often the provider publishes updates. If a value is undocumented, that entry won’t appear when you filter on it.</p>
      <h2>Contribute</h2>
      <p>Found a missing resource or an outdated entry? <a href={github + '/issues/new'}>Suggest a change on GitHub</a> or <a href={github + '#contributing'}>edit the catalog</a>.</p>
    </main> : detail ? <Detail d={detail} back={back} /> :
    <main>
      <section className="hero">
        <div className="wrap">
          <h1>Energy data explorer</h1>
          <p>Find datasets, network models, and data portals for energy research.</p>
          <div className="search">
            <Search size={22} />
            <input ref={search} value={query} aria-label="Search datasets"
              placeholder="Search datasets, variables, providers…"
              onChange={e => { setQuery(e.target.value); setLimit(pageSize) }} />
            {query ? <button aria-label="Clear search" onClick={() => { setQuery(''); setLimit(pageSize); search.current?.focus() }}><X size={20} /></button> : <kbd>/</kbd>}
          </div>
        </div>
      </section>
      <div className="wrap explorer">
        <aside className="desktop"><FilterPanel {...panel} /></aside>
        <section className="results">
          <div className="toolbar">
            <h2 aria-live="polite">{count}</h2>
            <button className="study" aria-pressed={studyActive} onClick={() => {
              setQuery('')
              change(studyActive ? empty : study)
            }}>
              <ListChecks size={17} />Load disaggregation
            </button>
            <button className="mobile-filter" onClick={() => dialog.current?.showModal()}>
              <SlidersHorizontal size={16} /> Filters{selected.length ? ` (${selected.length})` : ''}
            </button>
            <label className="sort">
              <span>Sort by</span>
              <select aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value)}>
                <option>Featured</option><option>Name A–Z</option><option>Name Z–A</option>
              </select>
              <ChevronDown size={16} />
            </label>
            {results.length > 1 && <div className="views">
              <button aria-label="Grid view" aria-pressed={!list} onClick={() => setList(false)}><LayoutGrid /></button>
              <button aria-label="List view" aria-pressed={list} onClick={() => setList(true)}><List /></button>
            </div>}
          </div>
          {selected.length > 0 && <div className="selected">
            {selected.map(({ key, label }) => <button key={key + label} onClick={() => change(
              key === 'year' || key === 'minBuses' ? { ...selection, [key]: '' } : toggle(selection, key, label)
            )}>{label}<X size={14} /></button>)}
          </div>}
          {results.length === 0 && <div className="no-results">
            <SearchX size={32} /><h3>No matching datasets</h3>
            <p>Try a different search or remove a filter.</p>
            <button className="primary" onClick={() => { setQuery(''); change(empty) }}>Clear search and filters</button>
          </div>}
          <div className={list || (studyActive && results.length === 1) ? 'cards list' : 'cards'}>
            {results.slice(0, limit).map(d => <Card key={d.id} d={d} />)}
          </div>
          {alternatives.length > 0 && <section className="alternatives">
            <h3>Need resident counts?</h3>
            <p>PV capacity, EV presence and resident counts are available here. Grid topology is unverified.</p>
            {alternatives.map(d => <a key={d.id} href={`#dataset/${d.id}`}>{d.title} <ArrowUpRight size={16} /></a>)}
          </section>}
          {limit < results.length && <button className="more" onClick={() => setLimit(limit + pageSize)}>Show more datasets<ChevronDown size={18} /></button>}
        </section>
      </div>
      <dialog ref={dialog} aria-label="Filter datasets">
        <FilterPanel {...panel} close={close} />
        <div className="apply"><button className="primary" onClick={close}>Show {count}</button></div>
      </dialog>
    </main>}
    <footer><div className="wrap">Open Energy Data<a href={github} target="_blank" rel="noreferrer">Contribute on GitHub <ArrowUpRight size={15} /></a></div></footer>
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
