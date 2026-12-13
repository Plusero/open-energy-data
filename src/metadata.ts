export const categories = {
  'customer-energy-use': 'Customer energy use',
  operations: 'Operations & markets',
  weather: 'Weather & solar',
  networks: 'Network models',
  assets: 'Grid assets & GIS',
  disturbances: 'Disturbances & security',
  'language-models': 'Language models',
}

export const regions = {
  AU: 'Australia', BE: 'Belgium', CH: 'Switzerland', DE: 'Germany',
  EU: 'Europe', FR: 'France', NL: 'Netherlands', SE: 'Sweden',
  UK: 'United Kingdom', US: 'United States', Global: 'Global', unknown: 'Unspecified',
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
