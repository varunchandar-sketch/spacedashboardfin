# Copy-Paste Prompt for Google Antigravity

Paste this single prompt into Antigravity after extracting the starter files into your project root:

---

Read `SPEC.md`, `src/config/pillarMapper.ts`, `public/data/top500-organisations.json`, and `public/data/deals.json`.

Scaffold and build the complete **Space Tech Ecosystem Obsidian Neuron Dashboard** using **React + Vite + TypeScript + `react-force-graph-2d`** (plus `lucide-react` for icons).

Key requirements to implement cleanly in one pass:
1. **Obsidian-Style Collapsible 6-Cluster Graph (HTML5 Canvas):**
   - No static outer circles. Render the 6 Pillar Hubs (`PILLARS` from `pillarMapper.ts`) that expand/collapse on click to reveal their member companies organically clustered around each hub with subtle tether lines.
   - Include an **"Expand All / Collapse All"** button and a **"Only Linked Companies"** toggle in the top toolbar.
   - Double-clicking any company enters **Local Focus Mode** (1st & 2nd degree deal neighbors) with an exit button.
2. **Company Logos + Level-of-Detail (LOD):**
   - Preload `logoUrl` images (falling back to `getLogoCandidates(org.domain)` and then a crisp 2-letter monogram circle if an image fails or `domain` is null).
   - At `globalScale < 1.1`, render glowing Obsidian nodes; at `globalScale >= 1.1` (or when hovered/selected), render circular clipped company logos with colored pillar rings and readable labels.
3. **Easily Clickable Synaptic Deal Lines:**
   - Set `linkHoverPrecision={10}` on `ForceGraph2D`, thicken and brighten hovered deal lines + endpoint nodes, show a hover tooltip, and open the deal summary + external `url` in the bottom **Selection Inspector** on click.
   - Support switching between **All Deals** and **2026 Deals Pulse** (animated particle/dash flow).
4. **Live Auto-Sync & Last Updated Badge:**
   - Load `/data/top500-organisations.json` and `/data/deals.json`, check the latest commit date from `https://api.github.com/repos/globalorbitshub-prog/space-atlas-open-data/commits?path=data/space-atlas-organisations.csv&per_page=1` (cached 6h in `localStorage`), and display `Last Updated: <date>` + CC BY 4.0 Space Atlas attribution.
5. **Sidebar Filters + Search-to-Fly:**
   - Filter by Search query, Continent, Country, Type, and Sector with live matched count (`Matched: X / 500`). Clicking a search result auto-expands its cluster and smoothly zooms the camera to that company.

Verify `npm run build` succeeds with zero TypeScript errors.
