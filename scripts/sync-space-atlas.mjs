#!/usr/bin/env node
/**
 * Daily sync script for Space Atlas Top 500 organisations.
 * Fetches the live dataset from globalorbitshub-prog/space-atlas-open-data,
 * checks the latest GitHub commit timestamp, selects & enriches the Top 500,
 * and writes public/data/top500-organisations.json.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const RAW_JSON_URL =
  'https://raw.githubusercontent.com/globalorbitshub-prog/space-atlas-open-data/main/data/space-atlas-organisations.json';
const COMMITS_API_URL =
  'https://api.github.com/repos/globalorbitshub-prog/space-atlas-open-data/commits?path=data/space-atlas-organisations.csv&per_page=1';

const DOMAIN_MAP = JSON.parse(
  await fs.readFile(path.resolve('src/data/companyDomains.json'), 'utf8')
);
const DEALS_DATA = JSON.parse(
  await fs.readFile(path.resolve('public/data/deals.json'), 'utf8')
);

const DEAL_SLUGS = new Set(
  (DEALS_DATA.deals || []).flatMap((d) => [d.source, d.target])
);

const SUPPLEMENTAL_ORGS = [
  {
    name: 'Satish Dhawan Space Centre (SDSC SHAR)',
    type: 'Spaceport/Launch Site',
    country: 'India',
    city: 'Sriharikota',
    continent: 'Asia',
    sectors: 'Launch Vehicles & Propulsion; Ground Systems & Infrastructure',
    profile_url: 'https://spaceatlas.space/entity/sdsc-sriharikota',
  },
  {
    name: 'Marsh Space Projects',
    type: 'Private Company',
    country: 'United States',
    city: 'New York',
    continent: 'Americas',
    sectors: 'Finance, Insurance & Investment; Consulting, Advisory & Assurance',
    profile_url: 'https://spaceatlas.space/entity/marsh-space-projects',
  },
];

const PILLAR_OVERRIDES = {
  exolaunch: ['partners', 'Launch Brokers'],
  'isispace-group-innovative-solutions-in-space': ['partners', 'Mission Integrators'],
  'kongsberg-satellite-services-ksat': ['partners', 'Ground Stations'],
  'marsh-space-projects': ['partners', 'Insurance & Capital'],
  apex: ['builders', 'SmallSat & Hosted OEMs'],
  'loft-orbital': ['builders', 'SmallSat & Hosted OEMs'],
  'airbus-defence-and-space': ['builders', 'Defense Primes'],
  'bellatrix-aerospace': ['builders', 'Payloads & Subsystems'],
  'sophia-space': ['satellite_makers', 'Orbital Data Centers'],
  skyserve: ['satellite_makers', 'Orbital Data Centers'],
  'planet-labs': ['satellite_makers', 'Earth Observation'],
  iceye: ['satellite_makers', 'Earth Observation'],
  digantara: ['satellite_makers', 'Defense & SDA'],
  'true-anomaly': ['satellite_makers', 'Defense & SDA'],
  'd-orbit': ['satellite_makers', 'In-Space Mobility'],
  'varda-space-industries': ['satellite_makers', 'In-Space Mobility'],
  'agnikul-cosmos': ['launch_vehicles', 'Micro-Lift (<500 kg)'],
  'rocket-lab': ['launch_vehicles', 'Micro-Lift (<500 kg)'],
  'skyroot-aerospace': ['launch_vehicles', 'Micro-Lift (<500 kg)'],
  hyimpulse: ['launch_vehicles', 'Small-Lift (500-2k kg)'],
  spacex: ['launch_vehicles', 'Medium & Heavy Lift'],
  'isro-indian-space-research-organisation': ['agencies', 'Major Civil Agencies'],
  'indian-national-space-promotion-and-authorization-centre-in-space': [
    'agencies',
    'Commercial & Reg Arms',
  ],
  'sdsc-sriharikota': ['spaceports', 'Public (Govt)'],
  'saxavord-spaceport': ['spaceports', 'Private (Commercial)'],
};

const MAJOR_COUNTRIES = new Set([
  'United States', 'India', 'United Kingdom', 'France', 'Germany', 'Japan',
  'China', 'Italy', 'Canada', 'Spain', 'Australia', 'South Korea', 'Israel',
  'Netherlands', 'Finland', 'Sweden', 'Norway', 'Belgium', 'Switzerland',
  'Luxembourg', 'Brazil', 'United Arab Emirates', 'New Zealand', 'Singapore',
  'South Africa', 'Egypt', 'Nigeria', 'Kenya',
]);

function slugify(url = '', name = '') {
  if (url.includes('/entity/')) {
    return url.split('/entity/').pop().replace(/^\/+|\/+$/g, '');
  }
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function classifyOrg(org, slug) {
  if (PILLAR_OVERRIDES[slug]) return PILLAR_OVERRIDES[slug];
  const otype = (org.type || '').trim();
  const secs = (org.sectors || '').split(';').map((s) => s.trim()).filter(Boolean);
  const primary = secs[0] || '';

  if (otype === 'Spaceport/Launch Site') {
    const isPub = /agency|centre|center|fuerza|state|govt|government|facility|missile range|pfrr|alcântara|barreira|plesetsk/i.test(org.name);
    return ['spaceports', isPub ? 'Public (Govt)' : 'Private (Commercial)'];
  }
  if (otype === 'Government Agency') {
    const isReg = secs.includes('Legal, Policy & Regulatory') || /in-space|nsil|antrix|commerce|fcc|faa|office|bureau|regulation|policy/i.test(org.name);
    return ['agencies', isReg ? 'Commercial & Reg Arms' : 'Major Civil Agencies'];
  }
  if (primary === 'Launch Vehicles & Propulsion' || (secs.includes('Launch Vehicles & Propulsion') && ['Startup', 'Private Company'].includes(otype) && secs[0] !== 'Satellites & Spacecraft')) {
    if (secs.includes('In-Orbit Services & Sustainability') && secs.includes('Satellites & Spacecraft')) {
      return ['satellite_makers', 'In-Space Mobility'];
    }
    return ['launch_vehicles', 'Launch & Propulsion'];
  }
  if (
    ['Incubator/Accelerator', 'Testing Facility', 'Industry Association'].includes(otype) ||
    [
      'Ground Systems & Infrastructure',
      'Software & Data Analytics',
      'Finance, Insurance & Investment',
      'Consulting, Advisory & Assurance',
      'Legal, Policy & Regulatory',
      'Community, Education & Networks',
      'Media, Marketing & Communications',
    ].includes(primary)
  ) {
    if (secs.includes('Ground Systems & Infrastructure')) return ['partners', 'Ground Stations'];
    if (secs.includes('Finance, Insurance & Investment') || otype === 'Incubator/Accelerator') return ['partners', 'Insurance & Capital'];
    return ['partners', 'Mission Integrators & Software'];
  }
  if (['Avionics & Components', 'Manufacturing & Materials', 'Robotics & Automation'].includes(primary)) {
    return ['builders', 'Payloads & Subsystems'];
  }
  if (secs.includes('Earth Observation & Remote Sensing')) return ['satellite_makers', 'Earth Observation'];
  if (secs.includes('In-Orbit Services & Sustainability') || secs.includes('Space Resources & Exploration')) return ['satellite_makers', 'In-Space Mobility'];
  if (secs.includes('Navigation & Positioning')) return ['satellite_makers', 'Defense & SDA'];
  if (secs.includes('Communications & Connectivity')) return ['satellite_makers', 'Connectivity & Constellations'];
  return ['satellite_makers', 'Satellites & Spacecraft'];
}

function scoreOrg(org, slug) {
  let score = 0;
  if (DEAL_SLUGS.has(slug)) score += 1000;
  if (DOMAIN_MAP[slug]) score += 350;
  if (org.country === 'India') score += 180;
  if (org.type === 'Spaceport/Launch Site') score += 300;
  else if (org.type === 'Government Agency') score += 220;
  else if (org.type === 'Private Company' || org.type === 'Startup') score += 140;
  else if (org.type === 'Research Institution') score += 80;
  else if (org.type === 'Incubator/Accelerator') score += 75;
  else if (['Academic Institution', 'Non-profit', 'Media & Publications', 'Advocacy'].includes(org.type)) score -= 40;

  if (MAJOR_COUNTRIES.has(org.country)) score += 45;
  const secs = (org.sectors || '').split(';').map((s) => s.trim()).filter(Boolean);
  score += Math.min(secs.length, 3) * 15;
  if (org.city) score += 10;
  return score;
}

async function main() {
  console.log('Fetching latest Space Atlas dataset...');
  const res = await fetch(RAW_JSON_URL);
  if (!res.ok) throw new Error(`Failed to fetch Space Atlas JSON: ${res.status}`);
  const rawJson = await res.json();

  let lastUpdated = rawJson.generated || new Date().toISOString().slice(0, 10);
  try {
    const commitRes = await fetch(COMMITS_API_URL, {
      headers: { 'User-Agent': 'space-tech-neuron-dashboard' },
    });
    if (commitRes.ok) {
      const commits = await commitRes.json();
      const commitDate = commits?.[0]?.commit?.committer?.date;
      if (commitDate) lastUpdated = commitDate;
    }
  } catch (err) {
    console.warn('GitHub commit lookup skipped:', err.message);
  }

  const existingById = new Map();
  try {
    const existingPath = path.resolve('public/data/top500-organisations.json');
    if (fs.existsSync(existingPath)) {
      const existingData = JSON.parse(fs.readFileSync(existingPath, 'utf8'));
      for (const item of existingData.organisations || []) {
        if (item?.id) existingById.set(item.id, item);
      }
    }
  } catch (err) {
    console.warn('Could not read existing top500-organisations.json:', err.message);
  }

  const seen = new Set();
  const candidates = [];
  for (const raw of [...SUPPLEMENTAL_ORGS, ...(rawJson.organisations || [])]) {
    const slug = slugify(raw.profile_url, raw.name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    const existing = existingById.get(slug);
    const [classifiedPillar, classifiedSubCluster] = classifyOrg(raw, slug);
    const domain = DOMAIN_MAP[slug] || existing?.domain || null;
    candidates.push({
      id: slug,
      name: raw.name,
      type: raw.type || '',
      country: raw.country || '',
      city: raw.city || '',
      continent: raw.continent || '',
      sectors: raw.sectors || '',
      profile_url: raw.profile_url || '',
      pillarId: existing?.pillarId || classifiedPillar,
      subCluster: existing?.subCluster || classifiedSubCluster,
      domain,
      logoUrl: domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=128` : null,
      hasDeals: DEAL_SLUGS.has(slug),
      score: scoreOrg(raw, slug),
      ...(existing?.region ? { region: existing.region } : {}),
      ...(existing?.stage ? { stage: existing.stage } : {}),
      ...(existing?.entityType ? { entityType: existing.entityType } : {}),
      ...(existing?.heritage ? { heritage: existing.heritage } : {}),
      ...(existing?.endBuyer ? { endBuyer: existing.endBuyer } : {}),
      ...(existing?.attrs ? { attrs: existing.attrs } : {}),
    });
  }

  const QUOTAS = {
    satellite_makers: 135,
    builders: 105,
    partners: 90,
    agencies: 65,
    launch_vehicles: 72,
    spaceports: 33,
  };

  const selected = [];
  const selectedIds = new Set();
  for (const [pid, quota] of Object.entries(QUOTAS)) {
    const bucket = candidates
      .filter((c) => c.pillarId === pid)
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    for (const item of bucket.slice(0, quota)) {
      selected.push(item);
      selectedIds.add(item.id);
    }
  }

  if (selected.length < 500) {
    const rest = candidates
      .filter((c) => !selectedIds.has(c.id))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    for (const item of rest.slice(0, 500 - selected.length)) {
      selected.push(item);
    }
  }

  const output = {
    name: 'Space Tech Ecosystem Top 500 Organisations',
    attribution: 'Space Atlas (spaceatlas.space), CC BY 4.0',
    license: 'https://creativecommons.org/licenses/by/4.0/',
    sourceRepo: 'https://github.com/globalorbitshub-prog/space-atlas-open-data',
    lastUpdated,
    count: selected.length,
    organisations: selected,
  };

  await fs.mkdir(path.resolve('public/data'), { recursive: true });
  await fs.writeFile(
    path.resolve('public/data/top500-organisations.json'),
    JSON.stringify(output, null, 2) + '\n',
    'utf8'
  );
  console.log(`Saved ${selected.length} organisations (lastUpdated: ${lastUpdated})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
