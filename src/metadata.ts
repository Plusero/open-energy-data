export const categories = {
  'customer-energy-use': 'Customer energy use',
  'electric-mobility': 'Electric mobility',
  operations: 'Operations & markets',
  'renewable-generation': 'Wind & solar generation',
  storage: 'Energy storage',
  weather: 'Weather & solar',
  networks: 'Network models',
  assets: 'Grid assets & GIS',
  disturbances: 'Disturbances & security',
  scenarios: 'Costs & scenarios',
  'language-models': 'Language models',
}

export const regions = {
  AU: 'Australia', BE: 'Belgium', BR: 'Brazil', CA: 'Canada', CH: 'Switzerland', CN: 'China',
  DE: 'Germany', DK: 'Denmark', ES: 'Spain', EU: 'Europe', FI: 'Finland', FR: 'France',
  GR: 'Greece', IE: 'Ireland', IT: 'Italy', KR: 'South Korea', NL: 'Netherlands', NO: 'Norway',
  NZ: 'New Zealand', PT: 'Portugal', SE: 'Sweden', TH: 'Thailand', UK: 'United Kingdom',
  US: 'United States', UY: 'Uruguay', Global: 'Global', unknown: 'Unspecified',
}

// The first field describes the easiest way to obtain the data.
export const access = {
  direct: ['Direct download', '✓ immediately downloadable'],
  registration: ['Registration', '📝 sign up needed'],
  package: ['Registration', '📝 registration; access depends on package'],
  subscription: ['Subscription', '🔒 IEEE DataPort subscription required'],
  archive: ['Direct download', '✓ open archive; 🔒 DataPort subscription'],
  downloads: ['Direct download', '✓ downloads; 📝 API key registration'],
} as const

export function flag(region: keyof typeof regions) {
  if (region === 'unknown') return ''
  if (region === 'Global') return '🌐'
  return [...(region === 'UK' ? 'GB' : region)].map(c => String.fromCodePoint(c.charCodeAt(0) + 127397)).join('')
}
