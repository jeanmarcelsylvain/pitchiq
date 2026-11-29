"use client";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { AtlasProvider, useAtlas, VIEWS } from "./AtlasProvider";
import Header from "./Header";
import FilterPanel from "./FilterPanel";
import KpiStrip from "./KpiStrip";
import DetailPanel from "./DetailPanel";
import MapControls from "./MapControls";
import Legend from "./Legend";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-ink-muted">Loading map…</div> });
const Loading = () => <div className="p-8 text-sm text-ink-muted">Loading…</div>;
const RankingsView = dynamic(() => import("./views/RankingsView"), { loading: Loading });
const CompareView = dynamic(() => import("./views/CompareView"), { loading: Loading });
const OriginsView = dynamic(() => import("./views/OriginsView"), { loading: Loading });
const SystemsView = dynamic(() => import("./views/SystemsView"), { loading: Loading });
const TrendsView = dynamic(() => import("./views/TrendsView"), { loading: Loading });
const PipelineView = dynamic(() => import("./views/PipelineView"), { loading: Loading });
const PlayersView = dynamic(() => import("./views/PlayersView"), { loading: Loading });
const MethodologyView = dynamic(() => import("./views/MethodologyView"), { loading: Loading });
const QualityView = dynamic(() => import("./views/QualityView"), { loading: Loading });

export default function AtlasApp() {
  return (
    <AtlasProvider>
      <Shell />
    </AtlasProvider>
  );
}

function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button className="absolute inset-0 bg-navy-950/40" aria-label="Close" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-2xl bg-paper-card shadow-2xl scroll-thin">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-paper-line bg-paper-card px-4 py-3">
          <div className="mx-auto h-1 w-10 rounded-full bg-paper-line absolute left-1/2 top-1.5 -translate-x-1/2" />
          <h2 className="font-display text-sm font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-md px-2 py-1 text-sm text-ink-muted hover:bg-paper">Done</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Shell() {
  const { view, selection, select } = useAtlas();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterRail, setFilterRail] = useState(true);
  const isAtlas = view === "atlas";

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <Header />
      <div className="flex min-h-0 flex-1">
        {/* desktop filter rail */}
        {filterRail && (
          <aside className="hidden w-72 shrink-0 overflow-y-auto border-r border-paper-line bg-paper-card scroll-thin lg:block" aria-label="Filters">
            <FilterPanel onCollapse={() => setFilterRail(false)} />
          </aside>
        )}
        {!filterRail && (
          <button onClick={() => setFilterRail(true)} className="hidden w-9 shrink-0 border-r border-paper-line bg-paper-card text-xs font-medium text-ink-muted [writing-mode:vertical-rl] hover:text-ink lg:block">
            Show filters
          </button>
        )}

        <main className="flex min-w-0 flex-1 flex-col">
          <KpiStrip />
          {isAtlas ? (
            <div className="flex min-h-0 flex-1">
              <div className="flex min-w-0 flex-1 flex-col">
                <MapControls />
                <div className="relative min-h-0 flex-1">
                  <MapView />
                  <Legend />
                </div>
              </div>
              <aside className="hidden w-[390px] shrink-0 overflow-y-auto border-l border-paper-line bg-paper-card scroll-thin md:block" aria-label="Details">
                <DetailPanel />
              </aside>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
              <div className="mx-auto max-w-7xl px-4 py-5 lg:px-6">
                {view === "rankings" && <RankingsView />}
                {view === "compare" && <CompareView />}
                {view === "origins" && <OriginsView />}
                {view === "systems" && <SystemsView />}
                {view === "trends" && <TrendsView />}
                {view === "pipeline" && <PipelineView />}
                {view === "players" && <PlayersView />}
                {view === "methodology" && <MethodologyView />}
                {view === "quality" && <QualityView />}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* detail drawer for non-map views */}
      {!isAtlas && selection && (
        <div className="fixed inset-0 z-40 hidden md:block" role="dialog" aria-modal="true" aria-label="Details">
          <button className="absolute inset-0 bg-navy-950/30" aria-label="Close details" onClick={() => select(null)} />
          <aside className="absolute inset-y-0 right-0 w-[420px] overflow-y-auto bg-paper-card shadow-2xl scroll-thin"><DetailPanel /></aside>
        </div>
      )}

      {/* mobile bottom bar */}
      <nav className="flex shrink-0 items-center justify-around border-t border-paper-line bg-paper-card py-1.5 lg:hidden" aria-label="Mobile">
        <button onClick={() => setFiltersOpen(true)} className="rounded-md px-3 py-1.5 text-xs font-semibold text-navy-900">Filters</button>
        <select aria-label="View" value={view} onChange={(e) => (window.location.hash = e.target.value)} className="rounded-md border border-paper-line bg-paper px-2 py-1 text-xs font-semibold">
          {VIEWS.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
        </select>
        <button disabled={!selection} onClick={() => select(selection)} className="rounded-md px-3 py-1.5 text-xs font-semibold text-navy-900 disabled:text-ink-faint md:hidden">Details</button>
      </nav>

      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters">
        <FilterPanel />
      </Sheet>
      {/* phone-only detail sheet (tablet and up show the side panel) */}
      <div className="md:hidden">
        <Sheet open={!!selection} onClose={() => select(null)} title="Details">
          <DetailPanel />
        </Sheet>
      </div>
    </div>
  );
}
