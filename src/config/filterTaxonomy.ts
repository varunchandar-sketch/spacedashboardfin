import type { PillarId } from './pillarMapper';

export interface FilterGroupDef {
  key: string;
  label: string;
  options: string[];
}

export interface PillarFilterDef {
  id: PillarId;
  label: string;
  groups: FilterGroupDef[];
}

export const GLOBAL_FILTERS: FilterGroupDef[] = [
  {
    key: 'region',
    label: 'Region / HQ',
    options: [
      'India',
      'North America',
      'Europe',
      'Middle East / MENA',
      'Asia-Pacific',
      'Rest of World',
    ],
  },
  {
    key: 'stage',
    label: 'Company Stage',
    options: [
      'Pre-Seed / Seed',
      'Series A–B',
      'Series C+ / Growth',
      'Public',
      'Government / Sovereign',
    ],
  },
  {
    key: 'entityType',
    label: 'Entity / Ownership Type',
    options: [
      'Private NewSpace',
      'Publicly Listed',
      'Defense Prime / Conglomerate',
      'State-Owned / Agency',
      'Academic / Non-Profit',
    ],
  },
  {
    key: 'heritage',
    label: 'Flight Heritage / Maturity',
    options: [
      'Pre-Flight / R&D',
      'Prototype / Tech-Demo Flown',
      'Operational Commercial Cadence',
      'Legacy / Established',
    ],
  },
  {
    key: 'endBuyer',
    label: 'Primary End-Buyer Focus',
    options: [
      'Commercial (B2B)',
      'Civil Government (B2G)',
      'Defense / Dual-Use',
      'Mixed',
    ],
  },
];

export const PILLAR_FILTERS: PillarFilterDef[] = [
  {
    id: 'satellite_makers',
    label: '1. Satellite Makers',
    groups: [
      {
        key: 'vertical',
        label: 'Customer Vertical',
        options: [
          'Orbital Data Centers & Space Edge AI',
          'Earth Observation (Optical, SAR, Hyperspectral)',
          'SatCom, D2D & Optical Relay',
          'IoT / M2M & Asset Tracking',
          'Alt-PNT, Weather & RF / SIGINT',
          'Defense & Space Domain Awareness (SDA)',
          'In-Space Mobility, Servicing (ISAM) & Re-Entry',
          'In-Space Mfg, Microgravity & Stations',
          'SBSP, Lunar & Research',
        ],
      },
      {
        key: 'massClass',
        label: 'Satellite Mass Class',
        options: [
          'Femto / Pico (< 1 kg)',
          'Nano / CubeSat (1–10 kg)',
          'MicroSat (10–100 kg)',
          'MiniSat (100–500 kg)',
          'Large (> 500 kg)',
        ],
      },
      {
        key: 'orbit',
        label: 'Target Orbit',
        options: [
          'LEO (Equatorial / Mid-Inc)',
          'Sun-Synchronous (SSO / Dawn-Dusk)',
          'MEO',
          'GEO / GTO',
          'Cislunar / Deep Space',
        ],
      },
    ],
  },
  {
    id: 'builders',
    label: '2. Spacecraft Builders',
    groups: [
      {
        key: 'builderType',
        label: 'Builder Type',
        options: [
          'SmallSat & Hosted Bus OEMs',
          'Aerospace & Defense Primes',
          'Payload & Subsystem Makers',
        ],
      },
      {
        key: 'formFactor',
        label: 'Form Factor',
        options: [
          'CubeSat (1U–16U)',
          'ESPA / MicroSat Bus',
          'Custom 100–500 kg Bus',
          'Payload-Only (No Bus)',
        ],
      },
      {
        key: 'integrationScope',
        label: 'Integration Scope',
        options: [
          'Bus Only',
          'Payload / Subsystem Only',
          'Turnkey (Bus + Payload + Ops)',
        ],
      },
    ],
  },
  {
    id: 'partners',
    label: '3. Ecosystem Partners',
    groups: [
      {
        key: 'partnerType',
        label: 'Partner / Broker Type',
        options: [
          'Launch Brokers & Aggregators',
          'Mission Integrators & Deployer OEMs',
          'Ground Stations (GSaaS) & Ops',
          'Insurance, Regulatory & Capital',
        ],
      },
      {
        key: 'deployerHW',
        label: 'Deployment Hardware',
        options: [
          'CubeSat Deployers (PODs)',
          'MicroSat Separation Rings',
          'Multi-Payload Adapters (ESPA / Rings)',
        ],
      },
    ],
  },
  {
    id: 'agencies',
    label: '4. National Space Agencies',
    groups: [
      {
        key: 'agencyType',
        label: 'Agency Type',
        options: [
          'Major Civil Agencies',
          'Emerging Sovereign Agencies',
          'Sovereign Commercial & Regulatory Arms',
        ],
      },
    ],
  },
  {
    id: 'launch_vehicles',
    label: '5. Launch Vehicles',
    groups: [
      {
        key: 'liftClass',
        label: 'Lift Class (LEO)',
        options: [
          'Micro-Lift (< 500 kg)',
          'Small-Lift (500–2,000 kg)',
          'Medium-Lift (2,000–20,000 kg)',
          'Heavy & Super-Heavy (> 20,000 kg)',
        ],
      },
      {
        key: 'propellant',
        label: 'Propellant / Architecture',
        options: [
          'Semi-Cryo (LOX / RP-1 or ATF)',
          'Methalox (LOX / CH4)',
          'Hydrolox (LOX / LH2)',
          'Solid / Hybrid',
        ],
      },
      {
        key: 'opStatus',
        label: 'Operational Status',
        options: [
          'Active Commercial Cadence',
          'First Orbital Flight Achieved',
          'In Development / Suborbital Test',
        ],
      },
      {
        key: 'orbitStage',
        label: 'Orbit & Upper Stage',
        options: [
          'Suborbital Only',
          'LEO / SSO Direct',
          'Restartable / Multi-Orbit Upper Stage',
          'MEO / GTO / Deep Space',
        ],
      },
      {
        key: 'reuseMode',
        label: 'Reusability & Launch Mode',
        options: [
          'Expendable',
          'Reusable Booster',
          'Reusable Upper Stage',
          'Mobile / Air / Sea Launch',
        ],
      },
    ],
  },
  {
    id: 'spaceports',
    label: '6. Spaceports',
    groups: [
      {
        key: 'ownership',
        label: 'Spaceport Ownership',
        options: [
          'Public (Government)',
          'Private (Commercial)',
          'Mixed (Public-Private)',
        ],
      },
      {
        key: 'inclination',
        label: 'Inclination Access',
        options: [
          'Equatorial / Low-Inclination',
          'Polar / Sun-Synchronous (SSO)',
          'Mid-Inclination / Multi-Azimuth',
        ],
      },
      {
        key: 'padInfra',
        label: 'Pad & Infrastructure',
        options: [
          'Fixed Complex Pads',
          'Modular / Mobile-Pad Ready',
          'Sea / Offshore Platform',
          'Horizontal / Air-Launch Runway',
        ],
      },
      {
        key: 'readiness',
        label: 'Operational Readiness',
        options: [
          'Active Orbital Launches',
          'Licensed / Pad Ready',
          'Under Construction / Planned',
        ],
      },
    ],
  },
];

export const GLOBAL_FILTER_KEYS = new Set([
  'region',
  'stage',
  'entityType',
  'heritage',
  'endBuyer',
]);

export function matchesFilterTaxonomy(
  org: any,
  filters: Record<string, string[]>,
  searchQuery = ''
): boolean {
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    const hay = [
      org.name,
      org.country,
      org.city,
      org.sectors,
      org.subCluster,
      org.region,
      ...Object.values(org.attrs || {}).flat(),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }

  for (const [key, selectedVals] of Object.entries(filters)) {
    if (!selectedVals || selectedVals.length === 0) continue;
    if (GLOBAL_FILTER_KEYS.has(key)) {
      if (!selectedVals.includes(org[key])) return false;
    } else {
      const val = org.attrs?.[key];
      if (val === undefined || val === null) return false;
      if (Array.isArray(val)) {
        if (!selectedVals.some((s) => val.includes(s))) return false;
      } else {
        if (!selectedVals.includes(val)) return false;
      }
    }
  }
  return true;
}
