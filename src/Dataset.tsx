import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, Boxes, BrainCircuit, CheckCircle2, Clock3,
  CloudSun, FileLock2, HousePlug, MapPin, Network, RadioTower, UserRound, Zap,
} from 'lucide-react'
import type { Dataset } from '../scripts/catalog.ts'
import { access, categories, regions } from './metadata.ts'
import { interval } from './search.ts'

const categoryIcons = {
  'customer-energy-use': HousePlug, operations: Activity, networks: Network, weather: CloudSun,
  disturbances: RadioTower, assets: Boxes, 'language-models': BrainCircuit,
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

export function Card({ d }: { d: Dataset }) {
  const seconds = d.components.find(c => c.seconds)?.seconds
  const size = d.buses?.length === 1 && d.buses[0].toLocaleString('en')
  return <a className="card" href={`#dataset/${d.id}`}>
    <div className="card-top"><Category d={d} /><Access d={d} /></div>
    <div className="card-content">
      <h3>{d.title}</h3><p>{d.summary}</p>
      {d.householdMetadata && <div className="tags" aria-label="Household metadata">
        {d.householdMetadata.map(field => <span key={field}>{field}</span>)}
      </div>}
    </div>
    <div className="card-bottom">
      {d.region !== 'unknown' && <span><MapPin />{regions[d.region]}</span>}
      {seconds ? <span><Clock3 />{seconds.length > 2 ? interval(Math.min(...seconds)) + '–' + interval(Math.max(...seconds)) : seconds.map(interval).join(' / ')}</span>
        : size ? <span><Network />{size} buses</span>
        : d.formats ? <span><Boxes />{d.formats[0]}</span>
        : <span><Zap />{d.origins?.[0] ?? categories[d.category]}</span>}
      <ArrowRight className="forward" />
    </div>
  </a>
}

export function Detail({ d, back }: { d: Dataset; back: () => void }) {
  const properties = [
    ['Location', d.region !== 'unknown' && regions[d.region]],
    ['Data origin', d.origins?.join(', ')],
    ['Granularity', d.granularity?.join(', ')],
    ['Formats', d.formats?.join(', ')],
    ['License', d.license],
    ['Households', d.households?.toLocaleString('en')],
    ['Household metadata', d.householdMetadata?.join(', ')],
    ['Buses', d.buses?.map(n => n.toLocaleString('en')).join(' / ')],
    ['Network type', d.network],
    ['Voltage level', d.voltage?.join(', ')],
    ['Topology', d.topology],
    ['Phases', d.phases],
    ['Time series', d.profiles && 'Included'],
  ]
  return <main tabIndex={-1} className="wrap page">
    <button className="back" onClick={back}><ArrowLeft size={17} />Back to datasets</button>
    <div className="detail-grid">
      <article>
        <div className="eyebrow"><Category d={d} />{categories[d.category]}</div>
        <h1>{d.title}</h1>
        {d.title !== d.name && <p className="full-name">{d.name}</p>}
        <p className="description">{d.description[0].toUpperCase() + d.description.slice(1)}.</p>
        <h2>Variables and coverage</h2>
        {d.components.map(({ variables, seconds, coverage }, i) => <section className="component" key={i}>
          <div className="tags">{variables.map(v => <span key={v}>{v}</span>)}</div>
          {seconds && <p>Sampling interval <strong>{seconds.map(interval).join(', ')}</strong></p>}
          {coverage && <p>Years covered <strong>{[...new Set(coverage)].join('–')}</strong></p>}
        </section>)}
        <h2>Dataset information</h2>
        <dl>{properties.map(([label, value]) => value && <div key={String(label)}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </article>
      <aside className="sources">
        <h2>Access and resources</h2>
        <Access d={d} />
        {d.access !== 'direct' && <p>{access[d.access][1].replace(/[✓📝🔒] ?/gu, '').replace(/^./, c => c.toUpperCase())}.</p>}
        {d.links.map(({ url, label }) => <a key={url} className={`source${label === 'open archive' ? ' archive' : ''}`}
          target="_blank" rel="noreferrer" href={url}>
          {label ?? new URL(url).hostname.replace(/^www\./, '')} <ArrowUpRight size={17} />
        </a>)}
      </aside>
    </div>
  </main>
}
