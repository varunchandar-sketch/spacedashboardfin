import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import ForceGraph2D, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from 'react-force-graph-2d';
import { forceCenter, forceCollide, forceManyBody, forceX, forceY } from 'd3-force';
import type { DealLink } from '../config/pillarMapper';
import { getOrgMonogram, type LogoImageCache } from '../services/logoCache';
import type {
  DealsMode,
  GraphLink,
  GraphNode,
  SelectionState,
} from '../types/graph';
import { HUB_ANCHORS, hubNodeId } from '../utils/graphBuilder';

export interface NeuronGraphHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  fitView: () => void;
  flyToNode: (nodeId: string) => void;
}

interface NeuronGraphProps {
  nodes: GraphNode[];
  links: GraphLink[];
  orgNameById: Map<string, string>;
  logoCache: LogoImageCache;
  logoTick: number;
  theme: 'dark' | 'light';
  dealsMode: DealsMode;
  selection: SelectionState;
  matchedIds: Set<string>;
  hasActiveFilters: boolean;
  localFocusOrgId: string | null;
  localFocusDegree1: Set<string>;
  posCacheRef: React.MutableRefObject<Map<string, { x: number; y: number }>>;
  onTogglePillar: (pillarId: GraphNode extends never ? never : any) => void;
  onSelectNode: (node: GraphNode) => void;
  onDoubleClickOrg: (orgId: string) => void;
  onSelectLink: (link: GraphLink) => void;
  onClearSelection: () => void;
}

type FGNode = NodeObject<GraphNode>;
type FGLink = LinkObject<GraphNode, GraphLink>;

function resolveEndpointId(endpoint: string | number | FGNode | undefined): string {
  if (endpoint == null) return '';
  if (typeof endpoint === 'object') return String(endpoint.id ?? '');
  return String(endpoint);
}

function hashCurvature(id: string, base: number, spread: number): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  const sign = h % 2 === 0 ? 1 : -1;
  const mag = base + ((Math.abs(h) % 100) / 100) * spread;
  return sign * mag;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(56, 189, 248, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const NeuronGraph = forwardRef<NeuronGraphHandle, NeuronGraphProps>(
  function NeuronGraph(
    {
      nodes,
      links,
      orgNameById,
      logoCache,
      logoTick,
      theme,
      dealsMode,
      selection,
      matchedIds,
      hasActiveFilters,
      localFocusOrgId,
      localFocusDegree1,
      posCacheRef,
      onTogglePillar,
      onSelectNode,
      onDoubleClickOrg,
      onSelectLink,
      onClearSelection,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const fgRef = useRef<ForceGraphMethods<FGNode, FGLink> | undefined>(undefined);
    const [dimensions, setDimensions] = useState({ width: 900, height: 640 });
    const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
    const [hoveredLink, setHoveredLink] = useState<FGLink | null>(null);
    const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);
    const [isSettlingLogos, setIsSettlingLogos] = useState(true);

    const lastNodeClickRef = useRef<{ id: string; time: number } | null>(null);
    const pendingFlyIdRef = useRef<string | null>(null);
    const prevFocusRef = useRef<string | null>(null);
    const hasInitialFitRef = useRef(false);

    // Keep live node lookup for flyToNode & tick caching
    const nodeByIdRef = useRef<Map<string, FGNode>>(new Map());
    useEffect(() => {
      const m = new Map<string, FGNode>();
      for (const n of nodes) {
        m.set(n.id, n as FGNode);
      }
      nodeByIdRef.current = m;
    }, [nodes]);

    // Briefly keep redraw active while logos finish preloading, then let autoPauseRedraw sleep
    useEffect(() => {
      setIsSettlingLogos(true);
      const timer = window.setTimeout(() => setIsSettlingLogos(false), 3200);
      return () => window.clearTimeout(timer);
    }, [logoTick]);

    // Observe container dimensions responsively
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const updateSize = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setDimensions({
            width: Math.floor(rect.width),
            height: Math.floor(rect.height),
          });
        }
      };
      updateSize();
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    const graphData = useMemo(
      () => ({
        nodes: nodes as FGNode[],
        links: links as FGLink[],
      }),
      [nodes, links]
    );

    // Configure d3-force cluster anchors, collision avoidance, and local-focus centering
    useEffect(() => {
      const fg = fgRef.current;
      if (!fg) return;

      if (localFocusOrgId) {
        fg.d3Force('center', forceCenter(0, 0) as any);
        fg.d3Force(
          'x',
          forceX<FGNode>((n) => (n.id === localFocusOrgId ? 0 : 0)).strength((n) =>
            n.id === localFocusOrgId ? 0.28 : 0.04
          ) as any
        );
        fg.d3Force(
          'y',
          forceY<FGNode>((n) => (n.id === localFocusOrgId ? 0 : 0)).strength((n) =>
            n.id === localFocusOrgId ? 0.28 : 0.04
          ) as any
        );
        fg.d3Force(
          'charge',
          forceManyBody<FGNode>().strength(-260).distanceMax(420) as any
        );
        fg.d3Force(
          'collide',
          forceCollide<FGNode>(28).strength(0.9).iterations(2) as any
        );
        const linkForce = fg.d3Force('link') as any;
        if (linkForce?.distance && linkForce?.strength) {
          linkForce.distance(135).strength(0.45);
        }
      } else {
        fg.d3Force('center', null as any);
        fg.d3Force(
          'x',
          forceX<FGNode>((n) => {
            if (n.nodeType === 'hub') return n.anchorX;
            const cachedHub = posCacheRef.current.get(hubNodeId(n.org.pillarId));
            return cachedHub?.x ?? HUB_ANCHORS[n.org.pillarId].x;
          }).strength((n) => (n.nodeType === 'hub' ? 0.88 : 0.23)) as any
        );
        fg.d3Force(
          'y',
          forceY<FGNode>((n) => {
            if (n.nodeType === 'hub') return n.anchorY;
            const cachedHub = posCacheRef.current.get(hubNodeId(n.org.pillarId));
            return cachedHub?.y ?? HUB_ANCHORS[n.org.pillarId].y;
          }).strength((n) => (n.nodeType === 'hub' ? 0.88 : 0.23)) as any
        );
        fg.d3Force(
          'charge',
          forceManyBody<FGNode>()
            .strength((n) => (n.nodeType === 'hub' ? -320 : -44))
            .distanceMax(280) as any
        );
        fg.d3Force(
          'collide',
          forceCollide<FGNode>((n) =>
            n.nodeType === 'hub' ? 40 : n.org.hasDeals ? 13 : 9.5
          )
            .strength(0.92)
            .iterations(2) as any
        );
        const linkForce = fg.d3Force('link') as any;
        if (linkForce?.distance && linkForce?.strength) {
          linkForce
            .distance((l: FGLink) => {
              if (l.linkType === 'cluster-tether') return 78;
              if (l.linkType === 'aggregated-deal') return 250;
              return 145;
            })
            .strength((l: FGLink) => {
              if (l.linkType === 'cluster-tether') return 0.34;
              return 0.05;
            });
        }
      }

      fg.d3ReheatSimulation();

      if (!hasInitialFitRef.current) {
        hasInitialFitRef.current = true;
        window.setTimeout(() => {
          fgRef.current?.zoomToFit(450, 90);
        }, 120);
      } else if (prevFocusRef.current !== localFocusOrgId) {
        prevFocusRef.current = localFocusOrgId;
        window.setTimeout(() => {
          fgRef.current?.zoomToFit(500, localFocusOrgId ? 110 : 85);
        }, 220);
      }
    }, [graphData, localFocusOrgId, posCacheRef]);

    // Execute queued flyToNode once node coordinates exist
    useEffect(() => {
      const targetId = pendingFlyIdRef.current;
      if (!targetId) return;
      let attempts = 0;
      const tryFly = () => {
        const node = nodeByIdRef.current.get(targetId);
        const fg = fgRef.current;
        if (fg && node && typeof node.x === 'number' && typeof node.y === 'number') {
          pendingFlyIdRef.current = null;
          fg.centerAt(node.x, node.y, 600);
          fg.zoom(2.4, 600);
          return;
        }
        attempts += 1;
        if (attempts < 20) {
          window.setTimeout(tryFly, 60);
        } else {
          pendingFlyIdRef.current = null;
        }
      };
      const timer = window.setTimeout(tryFly, 90);
      return () => window.clearTimeout(timer);
    }, [nodes]);

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => {
          const fg = fgRef.current;
          if (!fg) return;
          const current = fg.zoom();
          fg.zoom(Math.min(current * 1.45, 10), 300);
        },
        zoomOut: () => {
          const fg = fgRef.current;
          if (!fg) return;
          const current = fg.zoom();
          fg.zoom(Math.max(current / 1.45, 0.2), 300);
        },
        fitView: () => {
          fgRef.current?.zoomToFit(450, 80);
        },
        flyToNode: (nodeId: string) => {
          const fg = fgRef.current;
          const node = nodeByIdRef.current.get(nodeId);
          if (fg && node && typeof node.x === 'number' && typeof node.y === 'number') {
            fg.centerAt(node.x, node.y, 600);
            fg.zoom(2.4, 600);
          } else {
            pendingFlyIdRef.current = nodeId;
          }
        },
      }),
      []
    );

    const handleEngineTick = useCallback(() => {
      for (const n of nodeByIdRef.current.values()) {
        if (typeof n.x === 'number' && typeof n.y === 'number') {
          posCacheRef.current.set(String(n.id), { x: n.x, y: n.y });
        }
      }
    }, [posCacheRef]);

    const hoveredLinkEndpoints = useMemo(() => {
      if (!hoveredLink || hoveredLink.linkType === 'cluster-tether') {
        return new Set<string>();
      }
      return new Set<string>([
        resolveEndpointId(hoveredLink.source),
        resolveEndpointId(hoveredLink.target),
      ]);
    }, [hoveredLink]);

    const selectedEndpointIds = useMemo(() => {
      const ids = new Set<string>();
      if (!selection) return ids;
      if (selection.kind === 'org') {
        ids.add(selection.orgId);
      } else if (selection.kind === 'hub') {
        ids.add(hubNodeId(selection.pillarId));
      } else if (selection.kind === 'deal') {
        ids.add(selection.deal.source);
        ids.add(selection.deal.target);
      }
      return ids;
    }, [selection]);

    const bgColor = theme === 'dark' ? '#0b0e14' : '#f4f7fb';
    const textColor = theme === 'dark' ? '#e6edf7' : '#0f172a';
    const mutedTextColor = theme === 'dark' ? '#94a3b8' : '#475569';

    const drawNode = useCallback(
      (node: FGNode, ctx: CanvasRenderingContext2D, globalScale: number) => {
        const x = node.x ?? 0;
        const y = node.y ?? 0;
        const nodeId = String(node.id);
        const isHovered = hoveredNodeId === nodeId;
        const isSelected = selectedEndpointIds.has(nodeId);
        const isLinkEndpoint = hoveredLinkEndpoints.has(nodeId);
        const isHighlighted = isHovered || isSelected || isLinkEndpoint;

        if (node.nodeType === 'hub') {
          const r = isHighlighted ? 26 : 23;
          const color = node.pillar.color;

          // Obsidian ambient glow
          const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.1);
          glow.addColorStop(0, hexToRgba(color, isHighlighted ? 0.38 : 0.22));
          glow.addColorStop(1, hexToRgba(color, 0));
          ctx.beginPath();
          ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
          ctx.fillStyle = glow;
          ctx.fill();

          // Hub body
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = theme === 'dark' ? '#131824' : '#ffffff';
          ctx.fill();
          ctx.lineWidth = isHighlighted ? 3.2 : 2.3;
          ctx.strokeStyle = isHighlighted ? '#ffffff' : color;
          ctx.stroke();

          // Inner colored core ring
          ctx.beginPath();
          ctx.arc(x, y, r - 4, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(color, theme === 'dark' ? 0.16 : 0.11);
          ctx.fill();

          // Org count inside hub
          const countLabel =
            node.matchedCount !== node.totalCount
              ? `${node.matchedCount}/${node.totalCount}`
              : `${node.totalCount}`;
          ctx.font = `700 ${node.matchedCount !== node.totalCount ? 9.5 : 12}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = theme === 'dark' ? '#f8fafc' : '#0f172a';
          ctx.fillText(countLabel, x, y - 2);

          // Small expand/collapse indicator inside bottom of hub
          ctx.font = '600 8px Inter, sans-serif';
          ctx.fillStyle = color;
          ctx.fillText(node.expanded ? 'OPEN −' : 'COLLAPSED +', x, y + 10);

          // Pillar title below hub
          const labelFontSize = Math.max(9, Math.min(13, 12 / Math.pow(globalScale, 0.45)));
          ctx.font = `600 ${labelFontSize}px Inter, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.lineWidth = 3.5 / Math.max(0.5, globalScale);
          ctx.strokeStyle = bgColor;
          ctx.strokeText(node.pillar.shortLabel, x, y + r + 5);
          ctx.fillStyle = textColor;
          ctx.fillText(node.pillar.shortLabel, x, y + r + 5);
          return;
        }

        // Org node
        const org = node.org;
        const color = node.pillar.color;
        const isFocusCenter = localFocusOrgId === nodeId;
        const isFocusDeg1 = localFocusDegree1.has(nodeId);
        const showBadge =
          globalScale >= 1.1 ||
          isHighlighted ||
          isFocusCenter ||
          Boolean(localFocusOrgId) ||
          (org.hasDeals && globalScale >= 0.72);

        if (!showBadge) {
          // Zoomed-out Obsidian dot
          const dotR = org.hasDeals ? 5.2 : 3.4;

          if (org.hasDeals) {
            ctx.beginPath();
            ctx.arc(x, y, dotR * 1.9, 0, Math.PI * 2);
            ctx.fillStyle = hexToRgba(color, 0.22);
            ctx.fill();
          }

          ctx.beginPath();
          ctx.arc(x, y, dotR, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();

          if (org.hasDeals && globalScale >= 0.85) {
            const fs = Math.max(4, 10 / Math.max(0.75, globalScale));
            ctx.font = `500 ${fs}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.lineWidth = 2.5 / Math.max(0.6, globalScale);
            ctx.strokeStyle = bgColor;
            ctx.strokeText(org.name, x, y + dotR + 2.5);
            ctx.fillStyle = mutedTextColor;
            ctx.fillText(org.name, x, y + dotR + 2.5);
          }
          return;
        }

        // Detailed badge (Logo or Monogram)
        const scaleFactor = Math.pow(Math.max(1, globalScale), 0.35);
        const baseR = isFocusCenter
          ? 14
          : isHighlighted
            ? 11.5
            : org.hasDeals || isFocusDeg1
              ? 9.5
              : 7.4;
        const r = baseR / scaleFactor;
        const isFilterMatch = !hasActiveFilters || matchedIds.has(org.id);

        ctx.save();
        if (!isFilterMatch) {
          ctx.globalAlpha = 0.12;
        }

        if (hasActiveFilters && isFilterMatch) {
          ctx.beginPath();
          ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
          ctx.lineWidth = 2.2 / scaleFactor;
          ctx.strokeStyle = color;
          ctx.stroke();
        }

        if (isHighlighted || isFocusCenter) {
          const ringColor = isFocusCenter ? '#fbbf24' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(ringColor, 0.25);
          ctx.fill();
        }

        const img = logoCache.get(org.id);
        const hasValidImg = Boolean(img && img.complete && img.naturalWidth > 0);

        if (hasValidImg && img) {
          // Crisp light disc behind transparent favicons + pillar-colored ring
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();

          const innerR = Math.max(1, r - 1.4 / scaleFactor);
          ctx.save();
          ctx.beginPath();
          ctx.arc(x, y, innerR, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(img, x - innerR, y - innerR, innerR * 2, innerR * 2);
          ctx.restore();

          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.lineWidth = (isHighlighted ? 2.6 : 1.7) / scaleFactor;
          ctx.strokeStyle = isHighlighted ? '#38bdf8' : color;
          ctx.stroke();
        } else {
          // Clean 2-letter monogram fallback
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();

          ctx.lineWidth = (isHighlighted ? 2.4 : 1.3) / scaleFactor;
          ctx.strokeStyle = isHighlighted
            ? '#38bdf8'
            : theme === 'dark'
              ? 'rgba(255,255,255,0.45)'
              : 'rgba(15,23,42,0.25)';
          ctx.stroke();

          const monoSize = Math.max(3.5, r * 0.85);
          ctx.font = `700 ${monoSize}px Inter, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(getOrgMonogram(org.name), x, y + 0.3);
        }

        // Readable company name label underneath with contrast halo
        const showLabel =
          globalScale >= 1.28 || isHighlighted || org.hasDeals || Boolean(localFocusOrgId);
        if (showLabel) {
          const fontSize = Math.max(
            3.2,
            Math.min(11.5, (isHighlighted ? 12 : 10.5) / Math.pow(globalScale, 0.72))
          );
          ctx.font = `${isHighlighted || isFocusCenter ? '600' : '500'} ${fontSize}px Inter, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.lineWidth = 3 / Math.max(0.6, globalScale);
          ctx.strokeStyle = bgColor;
          ctx.strokeText(org.name, x, y + r + 2.5 / scaleFactor);
          ctx.fillStyle = isHighlighted || isFocusCenter ? textColor : mutedTextColor;
          ctx.fillText(org.name, x, y + r + 2.5 / scaleFactor);
        }
        ctx.restore();
      },
      [
        bgColor,
        hasActiveFilters,
        hoveredLinkEndpoints,
        hoveredNodeId,
        localFocusDegree1,
        localFocusOrgId,
        logoCache,
        matchedIds,
        mutedTextColor,
        selectedEndpointIds,
        textColor,
        theme,
      ]
    );

    const drawNodePointerArea = useCallback(
      (node: FGNode, paintColor: string, ctx: CanvasRenderingContext2D, globalScale: number) => {
        const x = node.x ?? 0;
        const y = node.y ?? 0;
        const r =
          node.nodeType === 'hub'
            ? 26
            : Math.max(8, 12 / Math.pow(Math.max(1, globalScale), 0.35));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = paintColor;
        ctx.fill();
      },
      []
    );

    const drawLinkPointerArea = useCallback(
      (link: FGLink, paintColor: string, ctx: CanvasRenderingContext2D, globalScale: number) => {
        // Ignore cluster-tether links completely so they never steal clicks/hovers
        if (link.linkType === 'cluster-tether') return;
        const src = typeof link.source === 'object' ? link.source : null;
        const tgt = typeof link.target === 'object' ? link.target : null;
        if (!src || !tgt || src.x == null || src.y == null || tgt.x == null || tgt.y == null) {
          return;
        }
        const cp = (link as unknown as { __controlPoints?: number[] }).__controlPoints;
        ctx.beginPath();
        ctx.moveTo(src.x, src.y);
        if (cp && cp.length === 2) {
          ctx.quadraticCurveTo(cp[0], cp[1], tgt.x, tgt.y);
        } else {
          ctx.lineTo(tgt.x, tgt.y);
        }
        ctx.strokeStyle = paintColor;
        ctx.lineWidth = Math.max(20 / Math.max(0.4, globalScale), 7);
        ctx.stroke();
      },
      []
    );

    const drawLinkAfter = useCallback(
      (link: FGLink, ctx: CanvasRenderingContext2D, globalScale: number) => {
        if (link.linkType !== 'aggregated-deal') return;
        const src = typeof link.source === 'object' ? link.source : null;
        const tgt = typeof link.target === 'object' ? link.target : null;
        if (!src || !tgt || src.x == null || src.y == null || tgt.x == null || tgt.y == null) {
          return;
        }
        const cp = (link as unknown as { __controlPoints?: number[] }).__controlPoints;
        const mx =
          cp && cp.length === 2
            ? 0.25 * src.x + 0.5 * cp[0] + 0.25 * tgt.x
            : (src.x + tgt.x) / 2;
        const my =
          cp && cp.length === 2
            ? 0.25 * src.y + 0.5 * cp[1] + 0.25 * tgt.y
            : (src.y + tgt.y) / 2;
        const label = `${link.weight} deal${link.weight > 1 ? 's' : ''}`;
        const fs = Math.max(6, Math.min(11, 10 / Math.pow(Math.max(0.5, globalScale), 0.4)));
        ctx.font = `600 ${fs}px "JetBrains Mono", monospace`;
        const textW = ctx.measureText(label).width;
        const padX = 5;
        const padY = 2.5;
        const boxW = textW + padX * 2;
        const boxH = fs + padY * 2;

        ctx.beginPath();
        ctx.roundRect(mx - boxW / 2, my - boxH / 2, boxW, boxH, boxH / 2);
        ctx.fillStyle = theme === 'dark' ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.94)';
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle =
          hoveredLink?.id === link.id ? '#38bdf8' : 'rgba(148, 163, 184, 0.45)';
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = hoveredLink?.id === link.id ? '#38bdf8' : textColor;
        ctx.fillText(label, mx, my + 0.5);
      },
      [hoveredLink, textColor, theme]
    );

    const isLinkSelected = useCallback(
      (link: FGLink): boolean => {
        if (!selection) return false;
        if (selection.kind === 'deal' && link.linkType === 'deal') {
          return link.deal.id === selection.deal.id;
        }
        if (selection.kind === 'aggregated-deal' && link.linkType === 'aggregated-deal') {
          const firstId = link.deals[0]?.id;
          return Boolean(firstId && selection.deals.some((d: DealLink) => d.id === firstId));
        }
        return false;
      },
      [selection]
    );

    const getLinkColor = useCallback(
      (link: FGLink) => {
        if (link.linkType === 'cluster-tether') {
          return theme === 'dark'
            ? 'rgba(148, 163, 184, 0.14)'
            : 'rgba(100, 116, 139, 0.16)';
        }
        const active = hoveredLink?.id === link.id || isLinkSelected(link);
        if (active) {
          return theme === 'dark' ? '#38bdf8' : '#0284c7';
        }
        if (link.linkType === 'deal') {
          if (hasActiveFilters) {
            const srcId = typeof link.source === 'object' ? String(link.source.id) : String(link.source);
            const tgtId = typeof link.target === 'object' ? String(link.target.id) : String(link.target);
            if (!matchedIds.has(srcId) || !matchedIds.has(tgtId)) {
              return theme === 'dark'
                ? 'rgba(148, 163, 184, 0.08)'
                : 'rgba(100, 116, 139, 0.08)';
            }
          }
          if (link.deal.isBiweekly2026) {
            return dealsMode === '2026'
              ? 'rgba(245, 158, 11, 0.92)'
              : 'rgba(245, 158, 11, 0.72)';
          }
        }
        if (link.linkType === 'aggregated-deal') {
          const has2026 = link.deals.some((d) => d.isBiweekly2026);
          if (dealsMode === '2026' && has2026) {
            return 'rgba(245, 158, 11, 0.82)';
          }
          return theme === 'dark'
            ? 'rgba(56, 189, 248, 0.58)'
            : 'rgba(14, 116, 144, 0.56)';
        }
        return theme === 'dark'
          ? 'rgba(96, 165, 250, 0.72)'
          : 'rgba(37, 99, 235, 0.65)';
      },
      [dealsMode, hasActiveFilters, hoveredLink, isLinkSelected, matchedIds, theme]
    );

    const getLinkWidth = useCallback(
      (link: FGLink) => {
        if (link.linkType === 'cluster-tether') return 0.7;
        const active = hoveredLink?.id === link.id || isLinkSelected(link);
        if (link.linkType === 'aggregated-deal') {
          const base = 1.8 + Math.min(link.weight, 8) * 0.75;
          return active ? base + 2.2 : base;
        }
        return active ? 3.8 : 2.0;
      },
      [hoveredLink, isLinkSelected]
    );

    const getLinkCurvature = useCallback((link: FGLink): number => {
      if (link.linkType === 'cluster-tether') {
        return hashCurvature(link.id, 0.04, 0.08);
      }
      if (link.linkType === 'aggregated-deal') {
        return hashCurvature(link.id, 0.16, 0.14);
      }
      return hashCurvature(link.id, 0.18, 0.16);
    }, []);

    const getLinkDash = useCallback(
      (link: FGLink): number[] | null => {
        if (link.linkType === 'cluster-tether') return null;
        if (dealsMode === '2026') {
          if (link.linkType === 'deal' && link.deal.isBiweekly2026) return [6, 4];
          if (link.linkType === 'aggregated-deal') return [6, 4];
        }
        return null;
      },
      [dealsMode]
    );

    const getParticlesCount = useCallback(
      (link: FGLink): number => {
        if (link.linkType === 'cluster-tether') return 0;
        if (dealsMode === '2026') {
          if (link.linkType === 'deal' && link.deal.isBiweekly2026) return 4;
          if (link.linkType === 'aggregated-deal') return 3;
          return 0;
        }
        if (link.linkType === 'deal' && link.deal.isBiweekly2026) return 2;
        return 0;
      },
      [dealsMode]
    );

    const handleNodeClick = useCallback(
      (node: FGNode) => {
        const id = String(node.id);
        const now = Date.now();
        const last = lastNodeClickRef.current;

        if (node.nodeType === 'org' && last && last.id === id && now - last.time < 320) {
          lastNodeClickRef.current = null;
          onDoubleClickOrg(node.org.id);
          return;
        }

        lastNodeClickRef.current = { id, time: now };

        if (node.nodeType === 'hub') {
          onTogglePillar(node.pillar.id);
          onSelectNode(node);
        } else {
          onSelectNode(node);
        }
      },
      [onDoubleClickOrg, onSelectNode, onTogglePillar]
    );

    const handleLinkClick = useCallback(
      (link: FGLink) => {
        if (link.linkType === 'cluster-tether') return;
        onSelectLink(link);
      },
      [onSelectLink]
    );

    const handleLinkHover = useCallback((link: FGLink | null) => {
      if (link && link.linkType === 'cluster-tether') {
        setHoveredLink(null);
        return;
      }
      setHoveredLink(link);
    }, []);

    const handleNodeHover = useCallback((node: FGNode | null) => {
      setHoveredNodeId(node ? String(node.id) : null);
    }, []);

    const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPointerPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }, []);

    const tooltipContent = useMemo(() => {
      if (!hoveredLink || hoveredLink.linkType === 'cluster-tether') return null;
      if (hoveredLink.linkType === 'deal') {
        const d = hoveredLink.deal;
        const src = orgNameById.get(d.source) ?? d.source;
        const tgt = orgNameById.get(d.target) ?? d.target;
        return `${src} ↔ ${tgt} · ${d.dealType} · ${d.date}`;
      }
      return `${hoveredLink.sourceLabel} ↔ ${hoveredLink.targetLabel} · ${hoveredLink.weight} Deal${hoveredLink.weight > 1 ? 's' : ''} (Click to inspect)`;
    }, [hoveredLink, orgNameById]);

    const showPointer = useMemo(() => {
      return Boolean(hoveredNodeId || hoveredLink);
    }, [hoveredLink, hoveredNodeId]);

    const hasActiveParticles = dealsMode === '2026' || links.some((l) => l.linkType === 'deal' && l.deal.isBiweekly2026);

    return (
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          setPointerPos(null);
          setHoveredLink(null);
          setHoveredNodeId(null);
        }}
        className="graph-canvas-wrap"
        style={{ cursor: showPointer ? 'pointer' : 'grab' }}
      >
        <ForceGraph2D<FGNode, FGLink>
          ref={fgRef}
          width={dimensions.width}
          height={dimensions.height}
          graphData={graphData}
          backgroundColor={bgColor}
          nodeId="id"
          nodeCanvasObject={drawNode}
          nodePointerAreaPaint={drawNodePointerArea}
          linkHoverPrecision={10}
          linkPointerAreaPaint={drawLinkPointerArea}
          linkCanvasObjectMode={(l) =>
            l.linkType === 'aggregated-deal' ? 'after' : undefined
          }
          linkCanvasObject={drawLinkAfter}
          linkColor={getLinkColor}
          linkWidth={getLinkWidth}
          linkCurvature={getLinkCurvature}
          linkLineDash={getLinkDash}
          linkDirectionalParticles={getParticlesCount}
          linkDirectionalParticleSpeed={0.006}
          linkDirectionalParticleWidth={dealsMode === '2026' ? 3.2 : 2.2}
          linkDirectionalParticleColor={() => '#fbbf24'}
          d3AlphaDecay={0.035}
          d3VelocityDecay={0.34}
          cooldownTime={3500}
          autoPauseRedraw={!hasActiveParticles && !isSettlingLogos}
          showPointerCursor={() => showPointer}
          onEngineTick={handleEngineTick}
          onNodeClick={handleNodeClick}
          onNodeHover={handleNodeHover}
          onLinkClick={handleLinkClick}
          onLinkHover={handleLinkHover}
          onBackgroundClick={onClearSelection}
        />

        {tooltipContent && pointerPos && (
          <div
            className="graph-tooltip"
            style={{
              left: Math.min(pointerPos.x + 14, Math.max(12, dimensions.width - 340)),
              top: Math.max(12, pointerPos.y - 38),
            }}
          >
            {tooltipContent}
          </div>
        )}
      </div>
    );
  }
);
