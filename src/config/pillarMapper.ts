export type PillarId =
  | 'satellite_makers'
  | 'builders'
  | 'partners'
  | 'agencies'
  | 'launch_vehicles'
  | 'spaceports';

export interface PillarMeta {
  id: PillarId;
  label: string;
  shortLabel: string;
  color: string;
  description: string;
}

export interface SpaceOrg {
  id: string;
  name: string;
  type: string;
  country: string;
  city: string;
  continent: string;
  sectors: string;
  profile_url: string;
  pillarId: PillarId;
  subCluster: string;
  domain: string | null;
  logoUrl: string | null;
  hasDeals: boolean;
  score: number;
  region: string;
  stage: string;
  entityType: string;
  heritage: string;
  endBuyer: string;
  attrs: Record<string, string | string[]>;
}

export interface DealLink {
  id: string;
  source: string;
  target: string;
  dealType: string;
  date: string;
  summary: string;
  sourceName: string;
  url: string;
  isBiweekly2026: boolean;
}

export const PILLARS: PillarMeta[] = [
  {
    id: 'satellite_makers',
    label: '1. Satellite Makers',
    shortLabel: 'Satellite Makers',
    color: '#ff4d6d',
    description: 'Earth observation, SatCom/D2D, orbital data centers, SDA, ISAM, stations & lunar'
  },
  {
    id: 'builders',
    label: '2. Spacecraft Builders',
    shortLabel: 'Spacecraft Builders',
    color: '#2878ff',
    description: 'SmallSat & hosted bus OEMs, aerospace & defense primes, payloads & subsystems'
  },
  {
    id: 'partners',
    label: '3. Ecosystem Partners',
    shortLabel: 'Ecosystem Partners',
    color: '#00b894',
    description: 'Launch brokers, mission integrators, deployer OEMs, GSaaS ground stations & space capital'
  },
  {
    id: 'agencies',
    label: '4. National Space Agencies',
    shortLabel: 'Space Agencies',
    color: '#9b5de5',
    description: 'Major civil agencies, emerging sovereign programs & commercial/regulatory arms'
  },
  {
    id: 'launch_vehicles',
    label: '5. Launch Vehicles',
    shortLabel: 'Launch Vehicles',
    color: '#ff9f1c',
    description: 'Micro-lift, small-lift, medium-lift & heavy/super-heavy orbital launchers'
  },
  {
    id: 'spaceports',
    label: '6. Spaceports',
    shortLabel: 'Spaceports',
    color: '#00a8e8',
    description: 'Public government ranges, commercial launch complexes & offshore/air-launch sites'
  }
];

export function slugifyOrg(profileUrl?: string, name = ''): string {
  if (profileUrl && profileUrl.includes('/entity/')) {
    return profileUrl.split('/entity/').pop()!.replace(/^\/+|\/+$/g, '');
  }
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function getLogoCandidates(domain?: string | null): string[] {
  if (!domain) return [];
  const token = import.meta.env?.VITE_LOGO_DEV_TOKEN;
  const urls: string[] = [];
  if (token) {
    urls.push(`https://img.logo.dev/${domain}?token=${token}&size=128&format=png`);
  }
  urls.push(`https://www.google.com/s2/favicons?domain=${domain}&sz=128`);
  urls.push(`https://icons.duckduckgo.com/ip3/${domain}.ico`);
  return urls;
}


