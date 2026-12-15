import { matchesFilterTaxonomy } from '../config/filterTaxonomy';
import { PILLARS, type DealLink, type PillarId, type PillarMeta, type SpaceOrg } from '../config/pillarMapper';
import type {
  AggregatedDealLink,
  ClusterTetherLink,
  DealsMode,
  DirectDealLink,
  FilterState,
  GraphLink,
  GraphNode,
  HubNode,
  OrgNode,
} from '../types/graph';

export const HUB_ANCHORS: Record<PillarId, { x: number; y: number }> = {
  satellite_makers: { x: -390, y: -230 },
  builders: { x: 0, y: -250 },
  partners: { x: 390, y: -230 },
  agencies: { x: -390, y: 230 },
  launch_vehicles: { x: 0, y: 250 },
  spaceports: { x: 390, y: 230 },
};

export const PILLAR_BY_ID: Record<PillarId, PillarMeta> = PILLARS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PillarId, PillarMeta>
);

export function hubNodeId(pillarId: PillarId): string {
  return `hub:${pillarId}`;
}

export function splitSectors(sectors: string | undefined | null): string[] {
  if (!sectors) return [];
  return sectors
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function matchesOrgFilters(org: SpaceOrg, filters: FilterState, searchQuery = ''): boolean {
  return matchesFilterTaxonomy(org, filters, searchQuery);
}

export function getActiveDeals(deals: DealLink[], dealsMode: DealsMode): DealLink[] {
  if (dealsMode === '2026') {
    return deals.filter((d) => d.isBiweekly2026);
  }
  return deals;
}

export function getLocalFocusNeighborhood(
  focusOrgId: string,
  deals: DealLink[]
): {
  nodeIds: Set<string>;
  degree1Ids: Set<string>;
  degree2Ids: Set<string>;
  focusDeals: DealLink[];
} {
  const adj = new Map<string, Set<string>>();
  for (const deal of deals) {
    if (!adj.has(deal.source)) adj.set(deal.source, new Set());
    if (!adj.has(deal.target)) adj.set(deal.target, new Set());
    adj.get(deal.source)!.add(deal.target);
    adj.get(deal.target)!.add(deal.source);
  }

  const degree1Ids = new Set<string>(adj.get(focusOrgId) ?? []);
  const degree2Ids = new Set<string>();
  for (const n1 of degree1Ids) {
    for (const n2 of adj.get(n1) ?? []) {
      if (n2 !== focusOrgId && !degree1Ids.has(n2)) {
        degree2Ids.add(n2);
      }
    }
  }

  const nodeIds = new Set<string>([focusOrgId, ...degree1Ids, ...degree2Ids]);
  const focusDeals = deals.filter(
    (d) => nodeIds.has(d.source) && nodeIds.has(d.target)
  );

  return { nodeIds, degree1Ids, degree2Ids, focusDeals };
}

export interface BuildGraphInput {
  orgs: SpaceOrg[];
  deals: DealLink[];
  filters: FilterState;
  searchQuery?: string;
  dealsMode: DealsMode;
  onlyLinked: boolean;
  expandedPillars: Set<PillarId>;
  localFocusOrgId: string | null;
  posCache: Map<string, { x: number; y: number }>;
}

export interface BuildGraphResult {
  nodes: GraphNode[];
  links: GraphLink[];
  matchedOrgs: SpaceOrg[];
  activeDeals: DealLink[];
  localFocusDegree1: Set<string>;
  localFocusDegree2: Set<string>;
}

export function buildGraphData({
  orgs,
  deals,
  filters,
  searchQuery = '',
  dealsMode,
  onlyLinked,
  expandedPillars,
  localFocusOrgId,
  posCache,
}: BuildGraphInput): BuildGraphResult {
  const activeDeals = getActiveDeals(deals, dealsMode);
  const orgById = new Map<string, SpaceOrg>();
  const dealCountByOrg = new Map<string, number>();

  for (const org of orgs) {
    orgById.set(org.id, org);
  }

  for (const deal of activeDeals) {
    dealCountByOrg.set(deal.source, (dealCountByOrg.get(deal.source) ?? 0) + 1);
    dealCountByOrg.set(deal.target, (dealCountByOrg.get(deal.target) ?? 0) + 1);
  }

  const allDealOrgIds = new Set<string>();
  for (const deal of deals) {
    allDealOrgIds.add(deal.source);
    allDealOrgIds.add(deal.target);
  }

  const matchedOrgs = orgs.filter((org) => {
    if (!matchesOrgFilters(org, filters, searchQuery)) return false;
    if (onlyLinked) {
      if (dealsMode === '2026') {
        return (dealCountByOrg.get(org.id) ?? 0) > 0;
      }
      return org.hasDeals || allDealOrgIds.has(org.id);
    }
    return true;
  });

  // Local Focus Mode: isolate focal company + 1st- and 2nd-degree deal neighbors
  if (localFocusOrgId && orgById.has(localFocusOrgId)) {
    const { nodeIds, degree1Ids, degree2Ids, focusDeals } =
      getLocalFocusNeighborhood(localFocusOrgId, activeDeals.length > 0 ? activeDeals : deals);

    // If activeDeals in 2026 mode had no links for focusOrgId, fall back to all deals so local focus is never empty
    const effectiveDeals =
      focusDeals.length > 0 || dealsMode === 'all'
        ? focusDeals
        : getLocalFocusNeighborhood(localFocusOrgId, deals).focusDeals;
    const effectiveNeighborhood =
      focusDeals.length > 0 || dealsMode === 'all'
        ? { nodeIds, degree1Ids, degree2Ids }
        : getLocalFocusNeighborhood(localFocusOrgId, deals);

    const focusNodes: OrgNode[] = [];
    let idx = 0;
    for (const id of effectiveNeighborhood.nodeIds) {
      const org = orgById.get(id);
      if (!org) continue;
      const saved = posCache.get(org.id);
      const angle = idx * 2.39996;
      const dist = id === localFocusOrgId ? 0 : effectiveNeighborhood.degree1Ids.has(id) ? 110 : 210;
      idx += 1;
      focusNodes.push({
        id: org.id,
        nodeType: 'org',
        org,
        pillar: PILLAR_BY_ID[org.pillarId],
        dealCount: dealCountByOrg.get(org.id) ?? 0,
        x: saved ? saved.x : Math.cos(angle) * dist,
        y: saved ? saved.y : Math.sin(angle) * dist,
      });
    }

    const focusLinks: DirectDealLink[] = effectiveDeals
      .filter((d) => orgById.has(d.source) && orgById.has(d.target))
      .map((deal) => ({
        id: `deal:${deal.id}`,
        linkType: 'deal',
        source: deal.source,
        target: deal.target,
        deal,
      }));

    return {
      nodes: focusNodes,
      links: focusLinks,
      matchedOrgs,
      activeDeals,
      localFocusDegree1: effectiveNeighborhood.degree1Ids,
      localFocusDegree2: effectiveNeighborhood.degree2Ids,
    };
  }

  // Standard 6-Cluster Collapsible Obsidian Graph
  const totalByPillar = new Map<PillarId, number>();
  const matchedByPillar = new Map<PillarId, SpaceOrg[]>();
  for (const p of PILLARS) {
    totalByPillar.set(p.id, 0);
    matchedByPillar.set(p.id, []);
  }
  for (const org of orgs) {
    totalByPillar.set(org.pillarId, (totalByPillar.get(org.pillarId) ?? 0) + 1);
  }
  for (const org of matchedOrgs) {
    matchedByPillar.get(org.pillarId)?.push(org);
  }

  const nodes: GraphNode[] = [];
  const links: GraphLink[] = [];
  const visibleOrgIds = new Set<string>();

  for (const pillar of PILLARS) {
    const anchor = HUB_ANCHORS[pillar.id];
    const hId = hubNodeId(pillar.id);
    const savedHubPos = posCache.get(hId);
    const hubX = savedHubPos?.x ?? anchor.x;
    const hubY = savedHubPos?.y ?? anchor.y;
    const isExpanded = expandedPillars.has(pillar.id);
    const pillarOrgs = matchedByPillar.get(pillar.id) ?? [];

    const hubNode: HubNode = {
      id: hId,
      nodeType: 'hub',
      pillar,
      totalCount: totalByPillar.get(pillar.id) ?? 0,
      matchedCount: pillarOrgs.length,
      expanded: isExpanded,
      anchorX: anchor.x,
      anchorY: anchor.y,
      x: hubX,
      y: hubY,
    };
    nodes.push(hubNode);

    if (isExpanded) {
      pillarOrgs.forEach((org, index) => {
        visibleOrgIds.add(org.id);
        const saved = posCache.get(org.id);
        // Deterministic golden-angle bloom around parent hub
        const angle = index * 2.39996;
        const radius = 44 + Math.sqrt(index + 1) * 14;
        const orgNode: OrgNode = {
          id: org.id,
          nodeType: 'org',
          org,
          pillar,
          dealCount: dealCountByOrg.get(org.id) ?? 0,
          x: saved ? saved.x : hubX + Math.cos(angle) * radius,
          y: saved ? saved.y : hubY + Math.sin(angle) * radius,
        };
        nodes.push(orgNode);

        const tether: ClusterTetherLink = {
          id: `tether:${hId}:${org.id}`,
          linkType: 'cluster-tether',
          source: hId,
          target: org.id,
        };
        links.push(tether);
      });
    }
  }

  const matchedOrgIdSet = new Set(matchedOrgs.map((o) => o.id));
  const aggregatedMap = new Map<
    string,
    {
      sourceId: string;
      targetId: string;
      sourceLabel: string;
      targetLabel: string;
      deals: DealLink[];
    }
  >();

  for (const deal of activeDeals) {
    const srcOrg = orgById.get(deal.source);
    const tgtOrg = orgById.get(deal.target);
    if (!srcOrg || !tgtOrg) continue;

    // Only include deals whose endpoints pass active filters
    if (!matchedOrgIdSet.has(srcOrg.id) || !matchedOrgIdSet.has(tgtOrg.id)) {
      continue;
    }

    const srcVisible = visibleOrgIds.has(srcOrg.id);
    const tgtVisible = visibleOrgIds.has(tgtOrg.id);

    if (srcVisible && tgtVisible) {
      const direct: DirectDealLink = {
        id: `deal:${deal.id}`,
        linkType: 'deal',
        source: srcOrg.id,
        target: tgtOrg.id,
        deal,
      };
      links.push(direct);
      continue;
    }

    const endpointA = srcVisible ? srcOrg.id : hubNodeId(srcOrg.pillarId);
    const endpointB = tgtVisible ? tgtOrg.id : hubNodeId(tgtOrg.pillarId);
    if (endpointA === endpointB) continue;

    const labelA = srcVisible ? srcOrg.name : PILLAR_BY_ID[srcOrg.pillarId].shortLabel;
    const labelB = tgtVisible ? tgtOrg.name : PILLAR_BY_ID[tgtOrg.pillarId].shortLabel;

    const [keyA, keyB] =
      endpointA < endpointB ? [endpointA, endpointB] : [endpointB, endpointA];
    const aggKey = `${keyA}__${keyB}`;

    const existing = aggregatedMap.get(aggKey);
    if (existing) {
      existing.deals.push(deal);
    } else {
      aggregatedMap.set(aggKey, {
        sourceId: endpointA,
        targetId: endpointB,
        sourceLabel: labelA,
        targetLabel: labelB,
        deals: [deal],
      });
    }
  }

  for (const [key, entry] of aggregatedMap.entries()) {
    const aggLink: AggregatedDealLink = {
      id: `agg:${key}`,
      linkType: 'aggregated-deal',
      source: entry.sourceId,
      target: entry.targetId,
      deals: entry.deals,
      weight: entry.deals.length,
      sourceLabel: entry.sourceLabel,
      targetLabel: entry.targetLabel,
    };
    links.push(aggLink);
  }

  return {
    nodes,
    links,
    matchedOrgs,
    activeDeals,
    localFocusDegree1: new Set(),
    localFocusDegree2: new Set(),
  };
}
