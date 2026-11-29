"use client";
import { useAtlas, VIEWS } from "./AtlasProvider";
import Search from "./Search";

export default function Header() {
  const { view, setView } = useAtlas();
  return (
    <header className="shrink-0 bg-navy-950 text-white">
      <div className="flex items-center gap-4 px-4 py-2.5 lg:px-5">
        <a href="#atlas" onClick={() => setView("atlas")} className="flex shrink-0 items-center gap-2.5" aria-label="Pathways home">
          <Mark />
          <div className="leading-tight">
            <div className="font-display text-[15px] font-bold tracking-tight">Pathways</div>
            <div className="hidden text-[11px] text-slate-300 sm:block">U.S. National Team Development Atlas</div>
          </div>
        </a>
        <div className="ml-auto w-full max-w-md"><Search /></div>
      </div>
      <nav className="hidden gap-1 overflow-x-auto px-3 lg:flex" aria-label="Sections">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            aria-current={view === v.id ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 pb-2 pt-1 text-[13px] font-medium transition ${view === v.id ? "border-flag-red text-white" : "border-transparent text-slate-300 hover:text-white"}`}
          >
            {v.label}
          </button>
        ))}
      </nav>
    </header>
  );
}

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#16294f" />
      <path d="M7 22 C 11 10, 17 26, 25 9" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="7" cy="22" r="2.6" fill="#c8102e" />
      <circle cx="25" cy="9" r="2.6" fill="#8fb3f0" />
    </svg>
  );
}
