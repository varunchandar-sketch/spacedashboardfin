import {
  Activity,
  Expand,
  Link2,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SyncMetadata } from '../services/spaceAtlasSync';
import type { DealsMode } from '../types/graph';

interface TopToolbarProps {
  theme: 'dark' | 'light';
  sidebarOpen: boolean;
  allExpanded: boolean;
  totalOrgs: number;
  dealsMode: DealsMode;
  allDealsCount: number;
  pulse2026Count: number;
  onlyLinked: boolean;
  syncMeta: SyncMetadata;
  isSyncing: boolean;
  syncNotice: string | null;
  onToggleSidebar: () => void;
  onToggleTheme: () => void;
  onToggleExpandAll: () => void;
  onChangeDealsMode: (mode: DealsMode) => void;
  onToggleOnlyLinked: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
  onSyncLive: () => void;
}

export function TopToolbar({
  theme,
  sidebarOpen,
  allExpanded,
  totalOrgs,
  dealsMode,
  allDealsCount,
  pulse2026Count,
  onlyLinked,
  syncMeta,
  isSyncing,
  syncNotice,
  onToggleSidebar,
  onToggleTheme,
  onToggleExpandAll,
  onChangeDealsMode,
  onToggleOnlyLinked,
  onZoomIn,
  onZoomOut,
  onFitView,
  onSyncLive,
}: TopToolbarProps) {
  return (
    <header className="top-toolbar">
      <div className="toolbar-left">
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Collapse Filters Sidebar' : 'Expand Filters Sidebar'}
          aria-label="Toggle filter sidebar"
        >
          {sidebarOpen ? <PanelLeftClose size={17} /> : <PanelLeftOpen size={17} />}
        </button>

        <div className="brand-block">
          <div className="brand-dot-cluster" aria-hidden="true">
            <span style={{ background: '#ff4d6d' }} />
            <span style={{ background: '#2878ff' }} />
            <span style={{ background: '#00b894' }} />
          </div>
          <div>
            <h1 className="brand-title">Space Tech Neuron</h1>
            <span className="brand-sub">Top {totalOrgs} Ecosystem Graph</span>
          </div>
        </div>
      </div>

      <div className="toolbar-center">
        <button
          type="button"
          className={`pill-btn ${allExpanded ? 'active' : ''}`}
          onClick={onToggleExpandAll}
          title={allExpanded ? 'Collapse all 6 clusters' : 'Expand all 500 organisations'}
        >
          {allExpanded ? <Minimize2 size={14} /> : <Expand size={14} />}
          <span>{allExpanded ? 'Collapse All' : `Expand All (${totalOrgs})`}</span>
        </button>

        <div className="segmented-control" role="group" aria-label="Deals view mode">
          <button
            type="button"
            className={`seg-btn ${dealsMode === 'all' ? 'active' : ''}`}
            onClick={() => onChangeDealsMode('all')}
          >
            All Deals ({allDealsCount})
          </button>
          <button
            type="button"
            className={`seg-btn seg-pulse ${dealsMode === '2026' ? 'active' : ''}`}
            onClick={() => onChangeDealsMode('2026')}
          >
            <Activity size={13} />
            <span>2026 Deals Pulse ({pulse2026Count})</span>
          </button>
        </div>

        <button
          type="button"
          className={`pill-btn ${onlyLinked ? 'active' : ''}`}
          onClick={onToggleOnlyLinked}
          title="Show only organisations with verified deals"
        >
          <Link2 size={14} />
          <span>Only Linked Companies</span>
        </button>
      </div>

      <div className="toolbar-right">
        <div className="zoom-group" role="group" aria-label="Zoom controls">
          <button type="button" className="icon-btn" onClick={onZoomIn} title="Zoom in">
            <ZoomIn size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={onZoomOut} title="Zoom out">
            <ZoomOut size={16} />
          </button>
          <button type="button" className="icon-btn" onClick={onFitView} title="Fit view">
            <Maximize2 size={15} />
          </button>
        </div>

        <div
          className={`status-pill ${syncMeta.hasNewerUpstream ? 'has-update' : ''}`}
          title={
            syncMeta.upstreamLastUpdated
              ? `Upstream Space Atlas commit: ${syncMeta.upstreamLastUpdated} | Bundled: ${syncMeta.bundledLastUpdated}`
              : `Bundled snapshot: ${syncMeta.bundledLastUpdated}`
          }
        >
          <span className="status-dot" />
          <span>Last Updated: {syncMeta.displayLastUpdated}</span>
        </div>

        <button
          type="button"
          className="pill-btn sync-btn"
          onClick={onSyncLive}
          disabled={isSyncing}
          title="Fetch live Space Atlas data from GitHub"
        >
          <RefreshCw size={14} className={isSyncing ? 'spin' : ''} />
          <span>{isSyncing ? 'Syncing…' : 'Sync Live'}</span>
        </button>

        {syncNotice && <span className="sync-notice">{syncNotice}</span>}

        <button
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  );
}
