import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Focus, Info, X } from 'lucide-react';
import { matchesFilterTaxonomy } from './config/filterTaxonomy';
import { PILLARS, type DealLink, type PillarId, type SpaceOrg } from './config/pillarMapper';
import { FilterSidebar } from './components/FilterSidebar';
import { NeuronGraph, type NeuronGraphHandle } from './components/NeuronGraph';
import { SelectionInspector } from './components/SelectionInspector';
import { TopToolbar } from './components/TopToolbar';
import { LogoImageCache } from './services/logoCache';
import {
  checkUpstreamCommitDate,
  loadInitialDatasets,
  syncLiveSpaceAtlas,
  type SyncMetadata,
} from './services/spaceAtlasSync';
import type {
  DealsMode,
  FilterState,
  GraphLink,
  GraphNode,
  SelectionState,
} from './types/graph';
import { buildGraphData } from './utils/graphBuilder';

const EMPTY_FILTERS: FilterState = {};

export function App() {
  const graphRef = useRef<NeuronGraphHandle>(null);
  const posCacheRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const logoCacheRef = useRef<LogoImageCache>(new LogoImageCache());

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [orgs, setOrgs] = useState<SpaceOrg[]>([]);
  const [deals, setDeals] = useState<DealLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [expandedPillars, setExpandedPillars] = useState<Set<PillarId>>(() => new Set());
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [searchQuery, setSearchQuery] = useState('');
  const [dealsMode, setDealsMode] = useState<DealsMode>('all');
  const [onlyLinked, setOnlyLinked] = useState(false);
  const [selection, setSelection] = useState<SelectionState>(null);
  const [localFocusOrgId, setLocalFocusOrgId] = useState<string | null>(null);
  const [logoTick, setLogoTick] = useState(0);

  const [syncMeta, setSyncMeta] = useState<SyncMetadata>({
    bundledLastUpdated: '2026-12-15',
    upstreamLastUpdated: null,
    displayLastUpdated: '2026-12-15',
    hasNewerUpstream: false,
    lastSyncedAt: null,
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  // Apply theme class to document body
  useEffect(() => {
    document.body.className = theme === 'dark' ? 'theme-dark' : 'theme-light';
  }, [theme]);

  // Initial load + logo preload + 6h cached upstream commit check
  useEffect(() => {
    let active = true;
    const logoCache = logoCacheRef.current;
    logoCache.setOnImageLoaded(() => {
      if (active) setLogoTick((t) => t + 1);
    });

    (async () => {
      try {
        const { orgsDataset, dealsDataset } = await loadInitialDatasets();
        if (!active) return;

        setOrgs(orgsDataset.organisations);
        setDeals(dealsDataset.deals);
        logoCache.preloadAll(orgsDataset.organisations);
        setLoading(false);

        const meta = await checkUpstreamCommitDate(orgsDataset.lastUpdated);
        if (active) setSyncMeta(meta);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load datasets');
        setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Escape key exits Local Focus or closes Inspector
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (localFocusOrgId) {
          setLocalFocusOrgId(null);
        } else if (selection) {
          setSelection(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [localFocusOrgId, selection]);

  const orgById = useMemo(() => {
    const m = new Map<string, SpaceOrg>();
    for (const o of orgs) m.set(o.id, o);
    return m;
  }, [orgs]);

  const orgNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const o of orgs) m.set(o.id, o.name);
    return m;
  }, [orgs]);

  const pulse2026Count = useMemo(
    () => deals.filter((d) => d.isBiweekly2026).length,
    [deals]
  );

  const hasActiveFilters = useMemo(
    () =>
      Boolean(searchQuery.trim()) ||
      Object.values(filters).some((vals) => vals && vals.length > 0),
    [filters, searchQuery]
  );

  const matchedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const org of orgs) {
      if (matchesFilterTaxonomy(org, filters, searchQuery)) {
        ids.add(org.id);
      }
    }
    return ids;
  }, [orgs, filters, searchQuery]);

  const graphState = useMemo(
    () =>
      buildGraphData({
        orgs,
        deals,
        filters,
        searchQuery,
        dealsMode,
        onlyLinked,
        expandedPillars,
        localFocusOrgId,
        posCache: posCacheRef.current,
      }),
    [orgs, deals, filters, searchQuery, dealsMode, onlyLinked, expandedPillars, localFocusOrgId]
  );

  const allExpanded = expandedPillars.size === PILLARS.length;

  const handleToggleExpandAll = useCallback(() => {
    setLocalFocusOrgId(null);
    setExpandedPillars((prev) => {
      if (prev.size === PILLARS.length) {
        return new Set();
      }
      return new Set(PILLARS.map((p) => p.id));
    });
  }, []);

  const handleExpandPillar = useCallback((pillarId: PillarId) => {
    setExpandedPillars((prev) => {
      if (prev.has(pillarId)) return prev;
      const next = new Set(prev);
      next.add(pillarId);
      return next;
    });
  }, []);

  const handleTogglePillar = useCallback((pillarId: PillarId) => {
    setExpandedPillars((prev) => {
      const next = new Set(prev);
      if (next.has(pillarId)) {
        next.delete(pillarId);
      } else {
        next.add(pillarId);
      }
      return next;
    });
  }, []);

  const handleToggleOnlyLinked = useCallback(() => {
    setLocalFocusOrgId(null);
    setOnlyLinked((prev) => {
      const next = !prev;
      if (next) {
        setExpandedPillars(new Set(PILLARS.map((p) => p.id)));
      }
      return next;
    });
  }, []);

  const handleSelectOrgAndFly = useCallback((org: SpaceOrg) => {
    setLocalFocusOrgId((prevFocus) => {
      // If currently in local focus on another org that doesn't include target, exit local focus
      if (prevFocus && prevFocus !== org.id) return null;
      return prevFocus;
    });
    setExpandedPillars((prev) => {
      if (prev.has(org.pillarId)) return prev;
      const next = new Set(prev);
      next.add(org.pillarId);
      return next;
    });
    setSelection({ kind: 'org', orgId: org.id });
    graphRef.current?.flyToNode(org.id);
  }, []);

  const handleSelectNode = useCallback((node: GraphNode) => {
    if (node.nodeType === 'hub') {
      setSelection({ kind: 'hub', pillarId: node.pillar.id });
    } else {
      setSelection({ kind: 'org', orgId: node.org.id });
    }
  }, []);

  const handleDoubleClickOrg = useCallback((orgId: string) => {
    setLocalFocusOrgId(orgId);
    setSelection({ kind: 'org', orgId });
  }, []);

  const handleSelectLink = useCallback(
    (link: GraphLink) => {
      if (link.linkType === 'cluster-tether') return;
      if (link.linkType === 'deal') {
        setSelection({ kind: 'deal', deal: link.deal });
      } else if (link.linkType === 'aggregated-deal') {
        setSelection({
          kind: 'aggregated-deal',
          deals: link.deals,
          title: `${link.sourceLabel} ↔ ${link.targetLabel} (${link.weight} Deal${link.weight > 1 ? 's' : ''})`,
        });
      }
    },
    []
  );

  const handleSyncLive = useCallback(async () => {
    setIsSyncing(true);
    setSyncNotice(null);
    try {
      const { updatedOrgs, updatedCount, metadata } = await syncLiveSpaceAtlas(
        orgs,
        syncMeta.bundledLastUpdated
      );
      setOrgs(updatedOrgs);
      setSyncMeta(metadata);
      setSyncNotice(`Synced ${updatedCount} orgs`);
      window.setTimeout(() => setSyncNotice(null), 4000);
    } catch (err) {
      setSyncNotice(err instanceof Error ? err.message : 'Sync failed');
      window.setTimeout(() => setSyncNotice(null), 5000);
    } finally {
      setIsSyncing(false);
    }
  }, [orgs, syncMeta.bundledLastUpdated]);

  const localFocusOrg = localFocusOrgId ? orgById.get(localFocusOrgId) : undefined;

  return (
    <div className="app-shell">
      <TopToolbar
        theme={theme}
        sidebarOpen={sidebarOpen}
        allExpanded={allExpanded}
        totalOrgs={orgs.length || 500}
        dealsMode={dealsMode}
        allDealsCount={deals.length}
        pulse2026Count={pulse2026Count}
        onlyLinked={onlyLinked}
        syncMeta={syncMeta}
        isSyncing={isSyncing}
        syncNotice={syncNotice}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onToggleExpandAll={handleToggleExpandAll}
        onChangeDealsMode={setDealsMode}
        onToggleOnlyLinked={handleToggleOnlyLinked}
        onZoomIn={() => graphRef.current?.zoomIn()}
        onZoomOut={() => graphRef.current?.zoomOut()}
        onFitView={() => graphRef.current?.fitView()}
        onSyncLive={handleSyncLive}
      />

      <div className="workspace-row">
        <FilterSidebar
          open={sidebarOpen}
          allOrgs={orgs}
          matchedOrgs={graphState.matchedOrgs}
          filters={filters}
          searchQuery={searchQuery}
          expandedPillars={expandedPillars}
          onChangeFilters={setFilters}
          onChangeSearchQuery={setSearchQuery}
          onClearAll={() => {
            setFilters(EMPTY_FILTERS);
            setSearchQuery('');
            setOnlyLinked(false);
          }}
          onPickCompany={handleSelectOrgAndFly}
          onTogglePillar={handleTogglePillar}
          onExpandPillar={handleExpandPillar}
        />

        <main className="graph-stage">
          {loading ? (
            <div className="stage-message">Loading Top 500 Space Tech Neuron Graph…</div>
          ) : loadError ? (
            <div className="stage-message error">{loadError}</div>
          ) : (
            <NeuronGraph
              ref={graphRef}
              nodes={graphState.nodes}
              links={graphState.links}
              orgNameById={orgNameById}
              logoCache={logoCacheRef.current}
              logoTick={logoTick}
              theme={theme}
              dealsMode={dealsMode}
              selection={selection}
              matchedIds={matchedIds}
              hasActiveFilters={hasActiveFilters}
              localFocusOrgId={localFocusOrgId}
              localFocusDegree1={graphState.localFocusDegree1}
              posCacheRef={posCacheRef}
              onTogglePillar={handleTogglePillar}
              onSelectNode={handleSelectNode}
              onDoubleClickOrg={handleDoubleClickOrg}
              onSelectLink={handleSelectLink}
              onClearSelection={() => setSelection(null)}
            />
          )}

          {localFocusOrg && (
            <div className="local-focus-banner">
              <Focus size={15} />
              <span>
                Local Focus: <strong>{localFocusOrg.name}</strong> (1st:{' '}
                {graphState.localFocusDegree1.size} · 2nd:{' '}
                {graphState.localFocusDegree2.size})
              </span>
              <button
                type="button"
                className="exit-focus-btn"
                onClick={() => setLocalFocusOrgId(null)}
              >
                <X size={13} />
                <span>Exit Focus</span>
              </button>
            </div>
          )}

          {!localFocusOrg && (
            <div className="graph-hint-pill">
              <Info size={13} />
              <span>
                Click a pillar hub to expand/collapse · Double-click any company for Local
                Focus · Hover or click synaptic lines for deal details
              </span>
            </div>
          )}
        </main>

        <SelectionInspector
          selection={selection}
          orgById={orgById}
          allDeals={deals}
          expandedPillars={expandedPillars}
          localFocusOrgId={localFocusOrgId}
          onClose={() => setSelection(null)}
          onSelectOrgAndFly={handleSelectOrgAndFly}
          onTogglePillar={handleTogglePillar}
          onEnterLocalFocus={(orgId) => setLocalFocusOrgId(orgId)}
          onExitLocalFocus={() => setLocalFocusOrgId(null)}
        />
      </div>

      <footer className="app-footer">
        <span>
          Data:{' '}
          <a href="https://spaceatlas.space" target="_blank" rel="noopener noreferrer">
            Space Atlas (spaceatlas.space)
          </a>{' '}
          ·{' '}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noopener noreferrer"
          >
            CC BY 4.0
          </a>
        </span>
        <span className="footer-stats">
          {expandedPillars.size}/6 Pillars Expanded · {graphState.matchedOrgs.length} Matched
          Organisations · {graphState.activeDeals.length} Active Deal Links
        </span>
      </footer>
    </div>
  );
}

export default App;
