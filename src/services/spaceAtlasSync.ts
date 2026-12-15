import { slugifyOrg, type SpaceOrg } from '../config/pillarMapper';
import type { DealsDataset, Top500Dataset } from '../types/graph';

const GITHUB_COMMITS_URL =
  'https://api.github.com/repos/globalorbitshub-prog/space-atlas-open-data/commits?path=data/space-atlas-organisations.csv&per_page=1';
const RAW_SPACE_ATLAS_JSON_URL =
  'https://raw.githubusercontent.com/globalorbitshub-prog/space-atlas-open-data/main/data/space-atlas-organisations.json';

const COMMIT_CACHE_KEY = 'space_atlas_commit_check_v1';
const LIVE_ENRICH_CACHE_KEY = 'space_atlas_live_enrich_v1_v3';
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

interface CommitCachePayload {
  commitDate: string;
  checkedAt: number;
  sha?: string;
}

export interface LiveOrgPatch {
  name?: string;
  type?: string;
  country?: string;
  city?: string;
  sectors?: string;
}

interface LiveEnrichCachePayload {
  syncedAt: string;
  patches: Record<string, LiveOrgPatch>;
}

interface RawAtlasOrg {
  name?: string;
  type?: string;
  country?: string;
  city?: string;
  sectors?: string;
  profile_url?: string;
}

export interface SyncMetadata {
  bundledLastUpdated: string;
  upstreamLastUpdated: string | null;
  displayLastUpdated: string;
  hasNewerUpstream: boolean;
  lastSyncedAt: string | null;
}

export async function loadInitialDatasets(): Promise<{
  orgsDataset: Top500Dataset;
  dealsDataset: DealsDataset;
}> {
  const [orgsRes, dealsRes] = await Promise.all([
    fetch('/data/top500-organisations.json'),
    fetch('/data/deals.json'),
  ]);

  if (!orgsRes.ok) {
    throw new Error(`Failed to load top500-organisations.json (${orgsRes.status})`);
  }
  if (!dealsRes.ok) {
    throw new Error(`Failed to load deals.json (${dealsRes.status})`);
  }

  const orgsDataset = (await orgsRes.json()) as Top500Dataset;
  const dealsDataset = (await dealsRes.json()) as DealsDataset;

  const cachedEnrich = readLiveEnrichCache();
  if (cachedEnrich) {
    orgsDataset.organisations = applyLivePatches(
      orgsDataset.organisations,
      cachedEnrich.patches
    );
  }

  return { orgsDataset, dealsDataset };
}

export function applyLivePatches(
  orgs: SpaceOrg[],
  patches: Record<string, LiveOrgPatch>
): SpaceOrg[] {
  return orgs.map((org) => {
    const patch = patches[org.id];
    if (!patch || !org.attrs) return org;
    return {
      ...org,
      name: patch.name || org.name,
      type: patch.type || org.type,
      country: patch.country || org.country,
      city: patch.city || org.city,
      sectors: patch.sectors || org.sectors,
    };
  });
}

export function readLiveEnrichCache(): LiveEnrichCachePayload | null {
  try {
    const raw = localStorage.getItem(LIVE_ENRICH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveEnrichCachePayload;
    if (!parsed || typeof parsed.patches !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function checkUpstreamCommitDate(
  bundledLastUpdated: string,
  forceRefresh = false
): Promise<SyncMetadata> {
  const cachedEnrich = readLiveEnrichCache();
  const cachedCommit = readCommitCache();

  if (
    !forceRefresh &&
    cachedCommit &&
    Date.now() - cachedCommit.checkedAt < SIX_HOURS_MS
  ) {
    return buildSyncMetadata(
      bundledLastUpdated,
      cachedCommit.commitDate,
      cachedEnrich?.syncedAt ?? null
    );
  }

  try {
    const res = await fetch(GITHUB_COMMITS_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) {
      return buildSyncMetadata(
        bundledLastUpdated,
        cachedCommit?.commitDate ?? null,
        cachedEnrich?.syncedAt ?? null
      );
    }
    const commits = (await res.json()) as Array<{
      sha?: string;
      commit?: { committer?: { date?: string }; author?: { date?: string } };
    }>;
    const isoDate =
      commits?.[0]?.commit?.committer?.date ||
      commits?.[0]?.commit?.author?.date;
    const commitDate = isoDate ? isoDate.slice(0, 10) : null;

    if (commitDate) {
      const payload: CommitCachePayload = {
        commitDate,
        checkedAt: Date.now(),
        sha: commits?.[0]?.sha,
      };
      try {
        localStorage.setItem(COMMIT_CACHE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    }

    return buildSyncMetadata(
      bundledLastUpdated,
      commitDate ?? cachedCommit?.commitDate ?? null,
      cachedEnrich?.syncedAt ?? null
    );
  } catch {
    return buildSyncMetadata(
      bundledLastUpdated,
      cachedCommit?.commitDate ?? null,
      cachedEnrich?.syncedAt ?? null
    );
  }
}

export async function syncLiveSpaceAtlas(
  currentOrgs: SpaceOrg[],
  bundledLastUpdated: string
): Promise<{
  updatedOrgs: SpaceOrg[];
  updatedCount: number;
  metadata: SyncMetadata;
}> {
  const [liveRes, commitMeta] = await Promise.all([
    fetch(RAW_SPACE_ATLAS_JSON_URL),
    checkUpstreamCommitDate(bundledLastUpdated, true),
  ]);

  if (!liveRes.ok) {
    throw new Error(`Space Atlas live fetch failed (${liveRes.status})`);
  }

  const rawJson = (await liveRes.json()) as RawAtlasOrg[] | { organisations?: RawAtlasOrg[] };
  const rawList: RawAtlasOrg[] = Array.isArray(rawJson)
    ? rawJson
    : Array.isArray(rawJson?.organisations)
      ? rawJson.organisations
      : [];

  const liveBySlug = new Map<string, RawAtlasOrg>();
  const liveByName = new Map<string, RawAtlasOrg>();
  for (const item of rawList) {
    const slug = slugifyOrg(item.profile_url, item.name || '');
    if (slug) liveBySlug.set(slug, item);
    if (item.name) liveByName.set(item.name.trim().toLowerCase(), item);
  }

  const patches: Record<string, LiveOrgPatch> = {};
  let updatedCount = 0;

  for (const org of currentOrgs) {
    const match =
      liveBySlug.get(org.id) ||
      liveByName.get(org.name.trim().toLowerCase());
    if (!match) continue;

    const patch: LiveOrgPatch = {
      name: match.name?.trim() || org.name,
      type: match.type?.trim() || org.type,
      country: match.country?.trim() || org.country,
      city: match.city?.trim() || org.city,
      sectors: match.sectors?.trim() || org.sectors,
    };
    patches[org.id] = patch;
    updatedCount += 1;
  }

  const syncedAt = new Date().toISOString().slice(0, 10);
  const cachePayload: LiveEnrichCachePayload = { syncedAt, patches };
  try {
    localStorage.setItem(LIVE_ENRICH_CACHE_KEY, JSON.stringify(cachePayload));
  } catch {
    // Ignore storage quota errors
  }

  const updatedOrgs = applyLivePatches(currentOrgs, patches);
  const displayDate = maxIsoDate(
    commitMeta.upstreamLastUpdated,
    bundledLastUpdated,
    syncedAt
  );

  return {
    updatedOrgs,
    updatedCount,
    metadata: {
      bundledLastUpdated,
      upstreamLastUpdated: commitMeta.upstreamLastUpdated,
      displayLastUpdated: displayDate,
      hasNewerUpstream: false,
      lastSyncedAt: syncedAt,
    },
  };
}

function readCommitCache(): CommitCachePayload | null {
  try {
    const raw = localStorage.getItem(COMMIT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CommitCachePayload;
    if (!parsed?.commitDate || !parsed?.checkedAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildSyncMetadata(
  bundledLastUpdated: string,
  upstreamLastUpdated: string | null,
  lastSyncedAt: string | null
): SyncMetadata {
  const displayLastUpdated = maxIsoDate(
    upstreamLastUpdated,
    bundledLastUpdated,
    lastSyncedAt
  );
  const hasNewerUpstream = Boolean(
    upstreamLastUpdated &&
      upstreamLastUpdated > bundledLastUpdated &&
      (!lastSyncedAt || upstreamLastUpdated > lastSyncedAt)
  );
  return {
    bundledLastUpdated,
    upstreamLastUpdated,
    displayLastUpdated,
    hasNewerUpstream,
    lastSyncedAt,
  };
}

function maxIsoDate(...dates: Array<string | null | undefined>): string {
  const valid = dates.filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}/.test(d)));
  if (valid.length === 0) return new Date().toISOString().slice(0, 10);
  return valid.sort().pop()!;
}
