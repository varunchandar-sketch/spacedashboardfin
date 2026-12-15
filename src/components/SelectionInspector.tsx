import {
  ArrowUpRight,
  Building2,
  Compass,
  Focus,
  Globe2,
  Handshake,
  Layers,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import type { DealLink, PillarId, SpaceOrg } from '../config/pillarMapper';
import { getOrgMonogram } from '../services/logoCache';
import type { SelectionState } from '../types/graph';
import { PILLAR_BY_ID, splitSectors } from '../utils/graphBuilder';

interface SelectionInspectorProps {
  selection: SelectionState;
  orgById: Map<string, SpaceOrg>;
  allDeals: DealLink[];
  expandedPillars: Set<PillarId>;
  localFocusOrgId: string | null;
  onClose: () => void;
  onSelectOrgAndFly: (org: SpaceOrg) => void;
  onTogglePillar: (pillarId: PillarId) => void;
  onEnterLocalFocus: (orgId: string) => void;
  onExitLocalFocus: () => void;
}

export function SelectionInspector({
  selection,
  orgById,
  allDeals,
  expandedPillars,
  localFocusOrgId,
  onClose,
  onSelectOrgAndFly,
  onTogglePillar,
  onEnterLocalFocus,
  onExitLocalFocus,
}: SelectionInspectorProps) {
  if (!selection) return null;

  return (
    <aside className="selection-inspector" aria-label="Selection Inspector">
      <div className="inspector-header">
        <span className="inspector-eyebrow">
          {selection.kind === 'org' && 'Organisation Profile'}
          {selection.kind === 'hub' && 'Cluster Pillar'}
          {selection.kind === 'deal' && 'Synaptic Deal Report'}
          {selection.kind === 'aggregated-deal' && 'Cluster Deal Bundle'}
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="Close inspector"
        >
          <X size={16} />
        </button>
      </div>

      <div className="inspector-body">
        {selection.kind === 'org' && (
          <OrgInspectorBody
            org={orgById.get(selection.orgId)}
            orgById={orgById}
            allDeals={allDeals}
            isLocalFocus={localFocusOrgId === selection.orgId}
            onSelectOrgAndFly={onSelectOrgAndFly}
            onEnterLocalFocus={onEnterLocalFocus}
            onExitLocalFocus={onExitLocalFocus}
          />
        )}

        {selection.kind === 'hub' && (
          <HubInspectorBody
            pillarId={selection.pillarId}
            orgById={orgById}
            allDeals={allDeals}
            isExpanded={expandedPillars.has(selection.pillarId)}
            onTogglePillar={onTogglePillar}
            onSelectOrgAndFly={onSelectOrgAndFly}
          />
        )}

        {selection.kind === 'deal' && (
          <DealInspectorBody
            deals={[selection.deal]}
            title={`${orgById.get(selection.deal.source)?.name ?? selection.deal.source} ↔ ${
              orgById.get(selection.deal.target)?.name ?? selection.deal.target
            }`}
            orgById={orgById}
            onSelectOrgAndFly={onSelectOrgAndFly}
          />
        )}

        {selection.kind === 'aggregated-deal' && (
          <DealInspectorBody
            deals={selection.deals}
            title={selection.title}
            orgById={orgById}
            onSelectOrgAndFly={onSelectOrgAndFly}
          />
        )}
      </div>
    </aside>
  );
}

function OrgInspectorBody({
  org,
  orgById,
  allDeals,
  isLocalFocus,
  onSelectOrgAndFly,
  onEnterLocalFocus,
  onExitLocalFocus,
}: {
  org: SpaceOrg | undefined;
  orgById: Map<string, SpaceOrg>;
  allDeals: DealLink[];
  isLocalFocus: boolean;
  onSelectOrgAndFly: (org: SpaceOrg) => void;
  onEnterLocalFocus: (orgId: string) => void;
  onExitLocalFocus: () => void;
}) {
  if (!org) return <p className="empty-state">Organisation not found.</p>;

  const pillar = PILLAR_BY_ID[org.pillarId];
  const sectors = splitSectors(org.sectors);
  const connectedDeals = allDeals.filter(
    (d) => d.source === org.id || d.target === org.id
  );

  return (
    <div className="inspector-stack">
      <div className="org-hero">
        <div className="org-avatar" style={{ borderColor: pillar.color }}>
          {org.logoUrl ? (
            <img
              src={org.logoUrl}
              alt={`${org.name} logo`}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
                const sibling = e.currentTarget.nextElementSibling as HTMLElement | null;
                if (sibling) sibling.style.display = 'flex';
              }}
            />
          ) : null}
          <span
            className="org-monogram"
            style={{
              backgroundColor: pillar.color,
              display: org.logoUrl ? 'none' : 'flex',
            }}
          >
            {getOrgMonogram(org.name)}
          </span>
        </div>

        <div className="org-hero-text">
          <h2 className="inspector-title">{org.name}</h2>
          <div className="org-badges">
            <span
              className="pillar-pill"
              style={{
                borderColor: pillar.color,
                color: pillar.color,
              }}
            >
              {pillar.shortLabel}
            </span>
            {org.subCluster && <span className="meta-pill">{org.subCluster}</span>}
          </div>
        </div>
      </div>

      <div className="meta-grid">
        <div className="meta-item">
          <Building2 size={14} />
          <span>{org.type}</span>
        </div>
        <div className="meta-item">
          <MapPin size={14} />
          <span>{[org.city, org.country].filter(Boolean).join(', ')}</span>
        </div>
        <div className="meta-item">
          <Globe2 size={14} />
          <span>{org.continent}</span>
        </div>
        {org.domain && (
          <div className="meta-item">
            <Compass size={14} />
            <span>{org.domain}</span>
          </div>
        )}
      </div>

      {sectors.length > 0 && (
        <div className="inspector-section">
          <div className="section-label">Sectors</div>
          <div className="tag-wrap">
            {sectors.map((s) => (
              <span key={s} className="sector-tag">
                {s}
              </span>
            ))}
          </div>
        </div>
      )}

      {(org.region || org.stage || org.entityType || org.heritage || org.endBuyer) && (
        <div className="inspector-section">
          <div className="section-label">Global Profile</div>
          <div className="tag-wrap">
            {[org.region, org.stage, org.entityType, org.heritage, org.endBuyer]
              .filter(Boolean)
              .map((val) => (
                <span key={val} className="sector-tag">
                  {val}
                </span>
              ))}
          </div>
        </div>
      )}

      {org.attrs && Object.keys(org.attrs).length > 0 && (
        <div className="inspector-section">
          <div className="section-label">Pillar Attributes</div>
          <div className="tag-wrap">
            {Object.entries(org.attrs).flatMap(([k, v]) => {
              const vals = Array.isArray(v) ? v : [v];
              return vals.filter(Boolean).map((item) => (
                <span key={`${k}:${item}`} className="sector-tag" title={k}>
                  {k}: {item}
                </span>
              ));
            })}
          </div>
        </div>
      )}

      <div className="action-row">
        {org.profile_url && (
          <a
            href={org.profile_url}
            target="_blank"
            rel="noopener noreferrer"
            className="primary-action-btn"
          >
            <span>Space Atlas Profile</span>
            <ArrowUpRight size={14} />
          </a>
        )}
        {connectedDeals.length > 0 &&
          (isLocalFocus ? (
            <button
              type="button"
              className="secondary-action-btn"
              onClick={onExitLocalFocus}
            >
              <Focus size={14} />
              <span>Exit Local Focus</span>
            </button>
          ) : (
            <button
              type="button"
              className="secondary-action-btn"
              onClick={() => onEnterLocalFocus(org.id)}
            >
              <Focus size={14} />
              <span>Local Focus</span>
            </button>
          ))}
      </div>

      <div className="inspector-section">
        <div className="section-label">
          <Handshake size={14} />
          <span>Verified Deals ({connectedDeals.length})</span>
        </div>

        {connectedDeals.length === 0 ? (
          <p className="empty-state">
            No verified deal links recorded for this organisation in the current snapshot.
          </p>
        ) : (
          <div className="deal-cards">
            {connectedDeals.map((deal) => {
              const partnerId = deal.source === org.id ? deal.target : deal.source;
              const partner = orgById.get(partnerId);
              return (
                <DealCard
                  key={deal.id}
                  deal={deal}
                  partner={partner}
                  partnerFallback={partnerId}
                  onClickPartner={partner ? () => onSelectOrgAndFly(partner) : undefined}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function HubInspectorBody({
  pillarId,
  orgById,
  allDeals,
  isExpanded,
  onTogglePillar,
  onSelectOrgAndFly,
}: {
  pillarId: PillarId;
  orgById: Map<string, SpaceOrg>;
  allDeals: DealLink[];
  isExpanded: boolean;
  onTogglePillar: (pillarId: PillarId) => void;
  onSelectOrgAndFly: (org: SpaceOrg) => void;
}) {
  const pillar = PILLAR_BY_ID[pillarId];
  const pillarOrgs = [...orgById.values()]
    .filter((o) => o.pillarId === pillarId)
    .sort((a, b) => (a.hasDeals === b.hasDeals ? b.score - a.score : a.hasDeals ? -1 : 1));

  const pillarDeals = allDeals.filter((d) => {
    const s = orgById.get(d.source);
    const t = orgById.get(d.target);
    return s?.pillarId === pillarId || t?.pillarId === pillarId;
  });

  return (
    <div className="inspector-stack">
      <div className="hub-banner" style={{ borderColor: pillar.color }}>
        <span className="pillar-dot lg" style={{ background: pillar.color }} />
        <div>
          <h2 className="inspector-title">{pillar.label}</h2>
          <p className="hub-desc">{pillar.description}</p>
        </div>
      </div>

      <div className="action-row">
        <button
          type="button"
          className="primary-action-btn"
          onClick={() => onTogglePillar(pillarId)}
        >
          <Layers size={14} />
          <span>{isExpanded ? 'Collapse Cluster' : `Expand Cluster (${pillarOrgs.length})`}</span>
        </button>
      </div>

      {pillarDeals.length > 0 && (
        <div className="inspector-section">
          <div className="section-label">
            <Handshake size={14} />
            <span>Deals Involving {pillar.shortLabel} ({pillarDeals.length})</span>
          </div>
          <div className="deal-cards">
            {pillarDeals.map((deal) => {
              const src = orgById.get(deal.source);
              const tgt = orgById.get(deal.target);
              return (
                <div key={deal.id} className="deal-card">
                  <div className="deal-card-top">
                    <span className="deal-type-badge">{deal.dealType}</span>
                    <span className="deal-date">
                      {deal.isBiweekly2026 && (
                        <span className="pulse-chip">
                          <Sparkles size={11} /> 2026
                        </span>
                      )}
                      {deal.date}
                    </span>
                  </div>
                  <div className="partner-links-inline">
                    {src && (
                      <button
                        type="button"
                        className="partner-chip"
                        onClick={() => onSelectOrgAndFly(src)}
                      >
                        {src.name}
                      </button>
                    )}
                    <span>↔</span>
                    {tgt && (
                      <button
                        type="button"
                        className="partner-chip"
                        onClick={() => onSelectOrgAndFly(tgt)}
                      >
                        {tgt.name}
                      </button>
                    )}
                  </div>
                  <p className="deal-summary">{deal.summary}</p>
                  <div className="deal-footer">
                    <span className="deal-source-name">{deal.sourceName}</span>
                    <a
                      href={deal.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="read-source-btn"
                    >
                      <span>Read Source</span>
                      <ArrowUpRight size={13} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="inspector-section">
        <div className="section-label">Key Organisations ({pillarOrgs.length})</div>
        <div className="org-mini-list">
          {pillarOrgs.slice(0, 20).map((org) => (
            <button
              key={org.id}
              type="button"
              className="org-mini-row"
              onClick={() => onSelectOrgAndFly(org)}
            >
              <span className="org-mini-name">{org.name}</span>
              <span className="org-mini-meta">
                {org.country}
                {org.hasDeals ? ' · Deal' : ''}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function DealInspectorBody({
  deals,
  title,
  orgById,
  onSelectOrgAndFly,
}: {
  deals: DealLink[];
  title: string;
  orgById: Map<string, SpaceOrg>;
  onSelectOrgAndFly: (org: SpaceOrg) => void;
}) {
  return (
    <div className="inspector-stack">
      <h2 className="inspector-title">{title}</h2>
      <div className="deal-cards">
        {deals.map((deal) => {
          const src = orgById.get(deal.source);
          const tgt = orgById.get(deal.target);
          return (
            <div key={deal.id} className="deal-card">
              <div className="deal-card-top">
                <span className="deal-type-badge">{deal.dealType}</span>
                <span className="deal-date">
                  {deal.isBiweekly2026 && (
                    <span className="pulse-chip">
                      <Sparkles size={11} /> 2026
                    </span>
                  )}
                  {deal.date}
                </span>
              </div>

              <div className="partner-links-inline">
                {src ? (
                  <button
                    type="button"
                    className="partner-chip"
                    onClick={() => onSelectOrgAndFly(src)}
                  >
                    {src.name}
                  </button>
                ) : (
                  <span>{deal.source}</span>
                )}
                <span>↔</span>
                {tgt ? (
                  <button
                    type="button"
                    className="partner-chip"
                    onClick={() => onSelectOrgAndFly(tgt)}
                  >
                    {tgt.name}
                  </button>
                ) : (
                  <span>{deal.target}</span>
                )}
              </div>

              <p className="deal-summary">{deal.summary}</p>

              <div className="deal-footer">
                <span className="deal-source-name">Source: {deal.sourceName}</span>
                <a
                  href={deal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="read-source-btn"
                >
                  <span>Read Source</span>
                  <ArrowUpRight size={13} />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DealCard({
  deal,
  partner,
  partnerFallback,
  onClickPartner,
}: {
  deal: DealLink;
  partner: SpaceOrg | undefined;
  partnerFallback: string;
  onClickPartner?: () => void;
}) {
  return (
    <div className="deal-card">
      <div className="deal-card-top">
        <span className="deal-type-badge">{deal.dealType}</span>
        <span className="deal-date">
          {deal.isBiweekly2026 && (
            <span className="pulse-chip">
              <Sparkles size={11} /> 2026
            </span>
          )}
          {deal.date}
        </span>
      </div>

      <div className="partner-row">
        <span className="partner-label">Partner:</span>
        {onClickPartner && partner ? (
          <button type="button" className="partner-chip" onClick={onClickPartner}>
            <span>{partner.name}</span>
            <span className="partner-country">({partner.country})</span>
          </button>
        ) : (
          <span>{partnerFallback}</span>
        )}
      </div>

      <p className="deal-summary">{deal.summary}</p>

      <div className="deal-footer">
        <span className="deal-source-name">{deal.sourceName}</span>
        <a
          href={deal.url}
          target="_blank"
          rel="noopener noreferrer"
          className="read-source-btn"
        >
          <span>Read Source</span>
          <ArrowUpRight size={13} />
        </a>
      </div>
    </div>
  );
}
