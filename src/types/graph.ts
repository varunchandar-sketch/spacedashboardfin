import type { DealLink, PillarId, PillarMeta, SpaceOrg } from '../config/pillarMapper';

export interface Top500Dataset {
  name: string;
  attribution: string;
  license: string;
  sourceRepo: string;
  lastUpdated: string;
  count: number;
  organisations: SpaceOrg[];
}

export interface DealsDataset {
  lastUpdated: string;
  count: number;
  deals: DealLink[];
}

export interface HubNode {
  id: string;
  nodeType: 'hub';
  pillar: PillarMeta;
  totalCount: number;
  matchedCount: number;
  expanded: boolean;
  anchorX: number;
  anchorY: number;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
}

export interface OrgNode {
  id: string;
  nodeType: 'org';
  org: SpaceOrg;
  pillar: PillarMeta;
  dealCount: number;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
}

export type GraphNode = HubNode | OrgNode;

export interface ClusterTetherLink {
  id: string;
  linkType: 'cluster-tether';
  source: string | GraphNode;
  target: string | GraphNode;
}

export interface DirectDealLink {
  id: string;
  linkType: 'deal';
  source: string | GraphNode;
  target: string | GraphNode;
  deal: DealLink;
}

export interface AggregatedDealLink {
  id: string;
  linkType: 'aggregated-deal';
  source: string | GraphNode;
  target: string | GraphNode;
  deals: DealLink[];
  weight: number;
  sourceLabel: string;
  targetLabel: string;
}

export type GraphLink = ClusterTetherLink | DirectDealLink | AggregatedDealLink;

export type FilterState = Record<string, string[]>;

export type DealsMode = 'all' | '2026';

export type SelectionState =
  | { kind: 'org'; orgId: string }
  | { kind: 'hub'; pillarId: PillarId }
  | { kind: 'deal'; deal: DealLink }
  | { kind: 'aggregated-deal'; deals: DealLink[]; title: string }
  | null;
