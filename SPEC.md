# Space Tech Ecosystem — Obsidian-Style Neuron Dashboard (`SPEC.md`)

## 1. Overview & Tech Stack
Build a fast, interactive network graph dashboard in **React 19 + Vite + TypeScript + `react-force-graph-2d`** (HTML5 Canvas) that visualizes the **Top 500 global space organisations** grouped into **6 collapsible Obsidian-style clusters** with verified B2B/B2G deal links.

- **Attribution (CC BY 4.0):** Display `Data: Space Atlas (spaceatlas.space) · CC BY 4.0` in the footer.
- **Data Sources (already generated in `public/data/`):**
  - `public/data/top500-organisations.json` (500 curated orgs with `id`, `name`, `type`, `country`, `city`, `continent`, `sectors`, `pillarId`, `subCluster`, `domain`, `logoUrl`, `hasDeals`).
  - `public/data/deals.json` (verified deal links between org `id`s).

## 2. Live Auto-Update & "Last Updated" Badge
- On mount, fetch `/data/top500-organisations.json` and `/data/deals.json`.
- Also check the live Space Atlas GitHub repo commit timestamp (`https://api.github.com/repos/globalorbitshub-prog/space-atlas-open-data/commits?path=data/space-atlas-organisations.csv&per_page=1`) cached in `localStorage` for 6 hours (to respect GitHub's 60 req/hr unauthenticated limit).
- If the live GitHub commit date is newer than the bundled `lastUpdated`, optionally fetch the live raw JSON (`https://raw.githubusercontent.com/globalorbitshub-prog/space-atlas-open-data/main/data/space-atlas-organisations.json`), filter/enrich the Top 500 IDs in memory, and display a crisp **`Last Updated: YYYY-MM-DD`** pill badge + manual **Sync Now** button in the top header.

## 3. Obsidian-Style Collapsible 6-Cluster Neuron Graph (No Static Outer Circles)
**Do NOT draw static outer SVG boundary circles.** Instead, model the graph organically like **Obsidian's Graph View**:

1. **6 Pillar Hub Nodes (`nodeType: 'hub'`):**
   - Each of the 6 pillars (`satellite_makers`, `builders`, `partners`, `agencies`, `launch_vehicles`, `spaceports`) is a large glowing hub node anchored in a balanced 2×3 hexagonal layout (`fx`/`fy` soft anchor via `d3.forceX`/`d3.forceY`).
   - **Collapsed state (default on initial load or toggleable):** Shows the 6 Pillar Hubs (displaying pillar name + org count badge) connected by aggregated inter-pillar deal lines (thickness = deal count between pillars). Users can click **"Expand All (500)"** or click any individual hub to expand/collapse that cluster!
   - **Expanded state:** Clicking a Pillar Hub expands its member companies around that hub using radial cluster forces (`forceX`/`forceY` toward the hub's coordinates + `forceCollide`), tethered to their hub with subtle semi-transparent filament edges (`linkType: 'cluster-tether'`).
2. **Company Nodes (`nodeType: 'org'`) with Logos & Level of Detail (LOD):**
   - Preload `logoUrl` images into a `Map<string, HTMLImageElement>` (`crossOrigin = 'anonymous'`).
   - Inside `nodeCanvasObject`:
     - When zoomed out (`globalScale < 1.1`), draw crisp Obsidian-style glowing colored dots (larger for companies with `hasDeals: true`).
     - When zoomed in (`globalScale >= 1.1`) or hovered/selected:
       - If `logoUrl` loaded cleanly, draw a white circular badge with a colored border ring and clip-draw the **company logo** inside!
       - If no logo exists or image failed, draw a sleek **2-letter monogram** circle in the pillar's accent color.
       - Render the company name label cleanly underneath with a subtle dark/light halo for legibility.
3. **Double-Click Local Graph Mode (Obsidian Focus):**
   - Double-clicking any company switches into **Local Graph Mode**, showing only that company + its 1st- and 2nd-degree deal partners, with a banner pill `"Local Focus: <Company> [Exit Focus]"`.

## 4. Generous Synaptic Deal Line Click & Hover UX
- Set `linkHoverPrecision={10}` on `<ForceGraph2D />` so thin deal lines have a wide ~20px invisible hit target.
- On link hover (`onLinkHover`):
  - Change cursor to `pointer`.
  - Highlight the hovered deal line in bright primary accent (`width: 3.5`), brighten its two endpoint company nodes, and show a floating tooltip (`Source ↔ Target · Deal Type · Date`).
- On link click (`onLinkClick`) or node click (`onNodeClick`):
  - Populate the **Selection Inspector Drawer/Panel** with full metadata, 1st-degree deal cards, verified summaries, and external source links (`Read Source ↗`).

## 5. Filters & Controls
- **Top Toolbar:**
  - `Expand All` / `Collapse All` clusters toggle
  - `All Links` vs `2026 Deals Pulse` (animated dashed flow along 2026 deal lines)
  - `Only Linked Companies` toggle (isolates the active deal network)
  - Zoom `+`, `-`, `Fit View`, and `Last Updated` badge
- **Collapsible Filter Sidebar:**
  - Instant search input (selecting a company auto-expands its cluster if collapsed and smoothly flies the camera `centerAt` + `zoom(2.2, 600)` onto its logo!)
  - Multi-select checkboxes for **Continent**, **Country** (top countries + India), **Organisation Type**, and **Sectors**.
