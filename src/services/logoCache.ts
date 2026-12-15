import { getLogoCandidates, type SpaceOrg } from '../config/pillarMapper';

/**
 * In-memory image cache for company logos drawn onto the HTML5 ForceGraph canvas.
 * IMPORTANT: Do NOT set `img.crossOrigin = 'anonymous'` because Google S2 and DuckDuckGo
 * icon endpoints omit CORS headers and fail to load when crossOrigin is set.
 */
export class LogoImageCache {
  private readonly loaded = new Map<string, HTMLImageElement>();
  private readonly status = new Map<string, 'loading' | 'loaded' | 'failed'>();
  private onBatchReady?: () => void;
  private rafPending = false;

  setOnImageLoaded(cb: () => void) {
    this.onBatchReady = cb;
  }

  get(orgId: string): HTMLImageElement | undefined {
    return this.loaded.get(orgId);
  }

  getStatus(orgId: string): 'loading' | 'loaded' | 'failed' | 'idle' {
    return this.status.get(orgId) ?? 'idle';
  }

  preloadAll(orgs: SpaceOrg[]) {
    for (const org of orgs) {
      if (this.status.has(org.id)) continue;
      const candidates = this.buildCandidates(org);
      if (candidates.length === 0) {
        this.status.set(org.id, 'failed');
        continue;
      }
      this.status.set(org.id, 'loading');
      this.tryCandidate(org.id, candidates, 0);
    }
  }

  private buildCandidates(org: SpaceOrg): string[] {
    const seen = new Set<string>();
    const list: string[] = [];
    if (org.logoUrl) {
      seen.add(org.logoUrl);
      list.push(org.logoUrl);
    }
    for (const candidate of getLogoCandidates(org.domain)) {
      if (!seen.has(candidate)) {
        seen.add(candidate);
        list.push(candidate);
      }
    }
    return list;
  }

  private tryCandidate(orgId: string, candidates: string[], index: number) {
    if (index >= candidates.length) {
      this.status.set(orgId, 'failed');
      return;
    }

    const img = new Image();
    // Intentionally NOT setting img.crossOrigin so non-CORS favicon endpoints load cleanly.
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';

    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        this.loaded.set(orgId, img);
        this.status.set(orgId, 'loaded');
        this.scheduleNotify();
      } else {
        this.tryCandidate(orgId, candidates, index + 1);
      }
    };

    img.onerror = () => {
      this.tryCandidate(orgId, candidates, index + 1);
    };

    img.src = candidates[index];
  }

  private scheduleNotify() {
    if (this.rafPending || !this.onBatchReady) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      this.onBatchReady?.();
    });
  }
}

export function getOrgMonogram(name: string): string {
  const cleaned = name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  if (!cleaned) return 'ST';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
}
