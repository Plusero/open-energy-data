import {
  Activity, ArrowLeft, ArrowUpRight, BatteryCharging, Boxes, BrainCircuit, Car, ChartColumn, CheckCircle2, Clock3,
  CloudSun, FileLock2, HousePlug, MapPin, Network, RadioTower, UserRound, Wind, Zap,
} from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import { access, categories, regions } from './metadata.ts'
import { interval, seriesMatches } from './search.ts'
import { CompareButton, type Shortlist } from './Compare.tsx'
import { facts } from './comparison.ts'
import { MatchInfo } from './Requirements.tsx'
import { evaluate, type Constraints, type Result } from './requirements.ts'

const none: Constraints = { filters: {}, year: '', minBuses: '' }
const host = (url: string) => new URL(url).hostname.replace(/^www\./, '')

const categoryIcons = {
  'customer-energy-use': HousePlug, operations: Activity, networks: Network, weather: CloudSun,
  disturbances: RadioTower, assets: Boxes, 'language-models': BrainCircuit, 'electric-mobility': Car,
  'renewable-generation': Wind, storage: BatteryCharging, scenarios: ChartColumn,
}

function Category({ d }: { d: Dataset }) {
  const Icon = categoryIcons[d.category]
  return <span className={`category ${d.category}`} title={categories[d.category]}>
    <Icon size={22} aria-label={categories[d.category]} />
  </span>
}

function Access({ d }: { d: Dataset }) {
  const label = access[d.access][0]
  const Icon = { 'Direct download': CheckCircle2, Registration: UserRound, Subscription: FileLock2 }[label]
  return <span className={`access ${d.access}`}><Icon size={14} />{label}</span>
}

export function Card({ result, shortlist, limits }: { result: Result; shortlist: Shortlist; limits: Constraints }) {
  const { d } = result
  const requested = result.checks.filter(c => c.facet === 'variables' && c.status === 'Available')
  const series = d.components.filter(c => seriesMatches(c, limits.filters, limits.year))
  const seconds = requested.length
    ? series.find(c => requested.some(r => c.variables.includes(r.label)))?.seconds
    : series.find(c => c.seconds)?.seconds
  const size = d.buses?.length === 1 && d.buses[0].toLocaleString('en')
  return <article className="card">
    <div className="card-top"><Category d={d} /><Access d={d} /></div>
    <div className="card-content">
      <h3><a href={`#dataset/${d.id}`}>{d.title}</a></h3><p>{d.summary}</p>
      {d.householdMetadata && <div className="tags" aria-label="Household metadata">
        {d.householdMetadata.map(field => <span key={field}>{field}</span>)}
      </div>}
      <MatchInfo result={result} />
    </div>
    <div className="card-bottom">
      {d.region !== 'unknown' && <span><MapPin />{regions[d.region]}</span>}
      {seconds ? <span><Clock3 />{seconds.length > 2 ? interval(Math.min(...seconds)) + '–' + interval(Math.max(...seconds)) : seconds.map(interval).join(' / ')}</span>
        : size ? <span><Network />{size} buses</span>
        : d.formats ? <span><Boxes />{d.formats[0]}</span>
        : <span><Zap />{d.origins?.[0] ?? categories[d.category]}</span>}
      <CompareButton d={d} shortlist={shortlist} />
    </div>
  </article>
}

export function Detail({ d, back, shortlist, similar }: { d: Dataset; back: () => void; shortlist: Shortlist; similar: Dataset[] }) {
  const properties = Object.entries(facts(d)).filter(([label, value]) => value ||
    ['License', 'Formats', 'Metadata checked'].includes(label))
  // The open archive avoids a subscription. Otherwise the first link is the provider's dataset page.
  const source = d.links.find(l => l.label === 'open archive') ?? d.links[0]
  const get = <a className="primary get" target="_blank" rel="noreferrer" href={source.url}>
    <span>Get the data<small>{host(source.url)}</small></span><ArrowUpRight size={19} />
  </a>
  return <main tabIndex={-1} className="wrap page">
    <button className="back" onClick={back}><ArrowLeft size={17} />Back to datasets</button>
    <div className="detail-grid">
      <article>
        <div className="eyebrow"><Category d={d} />{categories[d.category]}</div>
        <h1>{d.title}</h1>
        {d.title !== d.name && <p className="full-name">{d.name}</p>}
        <p className="description">{d.description[0].toUpperCase() + d.description.slice(1)}.</p>
        <div className="quick-get">{get}</div>
        <h2>Variables and coverage</h2>
        {d.components.map(({ variables, seconds, coverage, units }, i) => <section className="component" key={i}>
          <div className="tags">{variables.map(v => <span key={v}>{v}</span>)}</div>
          {units && <p>Units <strong>{units}</strong></p>}
          {seconds && <p>Sampling interval <strong>{seconds.map(interval).join(', ')}</strong></p>}
          {coverage && <p>Years covered <strong>{[...new Set(coverage)].join('–')}</strong></p>}
        </section>)}
        <h2>Dataset information</h2>
        {d.unavailable && <p>Unavailable in this release · {d.unavailable.join(', ')}</p>}
        <dl>{properties.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? 'Unknown'}</dd></div>)}</dl>
      </article>
      <aside className="sources">
        <h2>Access and resources</h2>
        <Access d={d} />
        {d.access !== 'direct' && <p>{access[d.access][1].replace(/[✓📝🔒] ?/gu, '').replace(/^./, c => c.toUpperCase())}.</p>}
        {get}
        <CompareButton d={d} shortlist={shortlist} />
        {d.links.filter(l => l !== source).map(({ url, label, kind }) => <a key={url} className="source"
          target="_blank" rel="noreferrer" href={url}>
          {kind === 'doi' ? new URL(url).pathname.slice(1) : label ?? host(url)} <ArrowUpRight size={17} />
        </a>)}
        {d.license === 'CC BY 4.0' && <a className="source" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0 terms <ArrowUpRight size={17} /></a>}
      </aside>
    </div>
    {similar.length > 0 && <section className="similar">
      <h2>Similar datasets</h2>
      <div className="cards">
        {similar.map(x => <Card key={x.id} result={evaluate(x, [], none)} shortlist={shortlist} limits={none} />)}
      </div>
    </section>}
  </main>
}
