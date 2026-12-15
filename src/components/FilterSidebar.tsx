import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { GLOBAL_FILTERS, PILLAR_FILTERS } from '../config/filterTaxonomy';
import { PILLARS, type PillarId, type SpaceOrg } from '../config/pillarMapper';
import { getOrgMonogram } from '../services/logoCache';
import type { FilterState } from '../types/graph';
import { PILLAR_BY_ID } from '../utils/graphBuilder';

interface FilterSidebarProps {
  open: boolean;
  allOrgs: SpaceOrg[];
  matchedOrgs: SpaceOrg[];
  filters: FilterState;
  searchQuery: string;
  expandedPillars: Set<PillarId>;
  onChangeFilters: (next: FilterState) => void;
  onChangeSearchQuery: (q: string) => void;
  onClearAll: () => void;
  onPickCompany: (org: SpaceOrg) => void;
  onTogglePillar: (pillarId: PillarId) => void;
  onExpandPillar?: (pillarId: PillarId) => void;
}

export function FilterSidebar({
  open,
  allOrgs,
  matchedOrgs,
  filters,
  searchQuery,
  expandedPillars,
  onChangeFilters,
  onChangeSearchQuery,
  onClearAll,
  onPickCompany,
  onTogglePillar,
  onExpandPillar,
}: FilterSidebarProps) {
  const [searchFocused, setSearchFocused] = useState(false);
  const [openGlobal, setOpenGlobal] = useState<Record<string, boolean>>({
    region: true,
    stage: false,
    entityType: false,
    heritage: false,
    endBuyer: false,
  });
  const [openPillars, setOpenPillars] = useState<Record<string, boolean>>({});

  // Precompute option counts across allOrgs for global & pillar filters
  const optionCounts = useMemo(() => {
    const counts: Record<string, Record<string, number>> = {};

    for (const group of GLOBAL_FILTERS) {
      counts[group.key] = {};
      for (const opt of group.options) {
        counts[group.key][opt] = 0;
      }
    }

    for (const pillar of PILLAR_FILTERS) {
      for (const group of pillar.groups) {
        counts[group.key] = {};
        for (const opt of group.options) {
          counts[group.key][opt] = 0;
        }
      }
    }

    for (const org of allOrgs) {
      for (const group of GLOBAL_FILTERS) {
        const val = (org as unknown as Record<string, unknown>)[group.key];
        if (typeof val === 'string' && counts[group.key][val] !== undefined) {
          counts[group.key][val] += 1;
        }
      }
      if (org.attrs) {
        for (const [key, val] of Object.entries(org.attrs)) {
          if (!counts[key]) continue;
          if (Array.isArray(val)) {
            for (const v of val) {
              if (counts[key][v] !== undefined) counts[key][v] += 1;
            }
          } else if (typeof val === 'string' && counts[key][val] !== undefined) {
            counts[key][val] += 1;
          }
        }
      }
    }

    return counts;
  }, [allOrgs]);

  const searchSuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allOrgs
      .filter(
        (org) =>
          org.name.toLowerCase().includes(q) ||
          org.country.toLowerCase().includes(q) ||
          org.city.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(q) ? 1 : 0;
        const bStarts = b.name.toLowerCase().startsWith(q) ? 1 : 0;
        if (aStarts !== bStarts) return bStarts - aStarts;
        if (a.hasDeals !== b.hasDeals) return a.hasDeals ? -1 : 1;
        return b.score - a.score;
      })
      .slice(0, 8);
  }, [allOrgs, searchQuery]);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; value: string; label: string }> = [];
    for (const [key, values] of Object.entries(filters)) {
      if (!values || values.length === 0) continue;
      for (const value of values) {
        chips.push({ key, value, label: value });
      }
    }
    return chips;
  }, [filters]);

  const hasAnyFilter = Boolean(searchQuery.trim()) || activeChips.length > 0;

  const toggleFilterOption = (key: string, value: string, pillarId?: PillarId) => {
    const current = filters[key] ?? [];
    const isAdding = !current.includes(value);
    const next = isAdding
      ? [...current, value]
      : current.filter((v) => v !== value);

    const updated: FilterState = { ...filters };
    if (next.length > 0) {
      updated[key] = next;
    } else {
      delete updated[key];
    }
    onChangeFilters(updated);

    if (isAdding && pillarId) {
      onExpandPillar?.(pillarId);
    }
  };

  if (!open) return null;

  return (
    <aside className="filter-sidebar" aria-label="Ecosystem filters">
      <div className="sidebar-top">
        <div className="matched-row">
          <span className="matched-counter">
            Matched: <strong>{matchedOrgs.length}</strong> / {allOrgs.length}
          </span>
          {hasAnyFilter && (
            <button type="button" className="text-link-btn" onClick={onClearAll}>
              Clear All
            </button>
          )}
        </div>

        <div className="search-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search company, city, country…"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onChangeSearchQuery('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}

          {searchFocused && searchSuggestions.length > 0 && (
            <div className="search-dropdown" role="listbox">
              {searchSuggestions.map((org) => {
                const pillar = PILLAR_BY_ID[org.pillarId];
                return (
                  <button
                    key={org.id}
                    type="button"
                    className="search-option"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onPickCompany(org);
                      setSearchFocused(false);
                    }}
                  >
                    <span
                      className="option-badge"
                      style={{ backgroundColor: pillar.color }}
                    >
                      {getOrgMonogram(org.name)}
                    </span>
                    <span className="option-meta">
                      <span className="option-name">{org.name}</span>
                      <span className="option-sub">
                        {org.country} · {pillar.shortLabel}
                      </span>
                    </span>
                    {org.hasDeals && <span className="deal-dot" title="Has deals" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeChips.length > 0 && (
          <div className="active-chips">
            {activeChips.map((chip) => (
              <button
                key={`${chip.key}:${chip.value}`}
                type="button"
                className="filter-chip"
                onClick={() => toggleFilterOption(chip.key, chip.value)}
              >
                <span>{chip.label}</span>
                <X size={12} />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="sidebar-scroll">
        <div className="pillar-legend-card">
          <div className="section-caption">6 Ecosystem Pillars (Click to toggle)</div>
          <div className="pillar-mini-grid">
            {PILLARS.map((p) => {
              const isOpen = expandedPillars.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`pillar-toggle-btn ${isOpen ? 'expanded' : ''}`}
                  onClick={() => onTogglePillar(p.id)}
                >
                  <span className="pillar-dot" style={{ background: p.color }} />
                  <span className="pillar-name">{p.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="section-caption" style={{ margin: '4px 2px 0' }}>
          Global Filters
        </div>
        {GLOBAL_FILTERS.map((group) => {
          const isOpen = Boolean(openGlobal[group.key]);
          const selected = filters[group.key] ?? [];
          return (
            <section key={group.key} className="facet-accordion">
              <button
                type="button"
                className="accordion-header"
                onClick={() =>
                  setOpenGlobal((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                }
                aria-expanded={isOpen}
              >
                <span className="accordion-title">
                  {group.label}
                  {selected.length > 0 && (
                    <span className="accordion-badge">{selected.length}</span>
                  )}
                </span>
                {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>

              {isOpen && (
                <div className="accordion-body">
                  {group.options.map((opt) => {
                    const checked = selected.includes(opt);
                    const count = optionCounts[group.key]?.[opt] ?? 0;
                    return (
                      <label
                        key={opt}
                        className={`facet-option ${checked ? 'checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFilterOption(group.key, opt)}
                        />
                        <span className="facet-label" title={opt}>
                          {opt}
                        </span>
                        <span className="facet-count">{count}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}

        <div className="section-caption" style={{ margin: '6px 2px 0' }}>
          Cascading Pillar Filters
        </div>
        {PILLAR_FILTERS.map((pillar) => {
          const isOpen = Boolean(openPillars[pillar.id]);
          const pillarMeta = PILLAR_BY_ID[pillar.id];
          const activeInPillar = pillar.groups.reduce(
            (sum, g) => sum + (filters[g.key]?.length ?? 0),
            0
          );

          return (
            <section key={pillar.id} className="facet-accordion">
              <button
                type="button"
                className="accordion-header"
                onClick={() =>
                  setOpenPillars((prev) => ({ ...prev, [pillar.id]: !prev[pillar.id] }))
                }
                aria-expanded={isOpen}
              >
                <span className="accordion-title">
                  <span
                    className="pillar-dot"
                    style={{ background: pillarMeta?.color ?? '#64748b' }}
                  />
                  <span>{pillar.label}</span>
                  {activeInPillar > 0 && (
                    <span className="accordion-badge">{activeInPillar}</span>
                  )}
                </span>
                {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
              </button>

              {isOpen && (
                <div className="accordion-body pillar-accordion-body">
                  {pillar.groups.map((group, idx) => {
                    const selected = filters[group.key] ?? [];
                    return (
                      <div key={group.key} className={idx > 0 ? 'pillar-subgroup' : ''}>
                        <div className="pillar-subgroup-header">{group.label}</div>
                        {group.options.map((opt) => {
                          const checked = selected.includes(opt);
                          const count = optionCounts[group.key]?.[opt] ?? 0;
                          return (
                            <label
                              key={opt}
                              className={`facet-option ${checked ? 'checked' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleFilterOption(group.key, opt, pillar.id)}
                              />
                              <span className="facet-label" title={opt}>
                                {opt}
                              </span>
                              <span className="facet-count">{count}</span>
                            </label>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
}
