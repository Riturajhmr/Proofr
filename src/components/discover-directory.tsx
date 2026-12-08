"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { FounderCard } from "@/components/ui";
import { filterAndSortMatches, type ScoredFounder } from "@/lib/matching";

export function DiscoverDirectory({
  founders,
  profileConfigured,
  profileAvailable,
  profileError = false,
}: {
  founders: ScoredFounder[];
  profileConfigured: boolean;
  profileAvailable: boolean;
  profileError?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("All industries");
  const [location, setLocation] = useState("All locations");
  const [minimumScore, setMinimumScore] = useState("0");
  const [sort, setSort] = useState<"best" | "startup" | "founder">("best");
  const industries = useMemo(() => [...new Set(founders.map(row => row.founder.industry))].sort(), [founders]);
  const locations = useMemo(() => [...new Set(founders.map(row => row.founder.location))].sort(), [founders]);
  const filtered = useMemo(() => filterAndSortMatches(founders, {
    query, industry: industry === "All industries" ? undefined : industry,
    location: location === "All locations" ? undefined : location,
    minimumScore: Number(minimumScore) || undefined, sort,
  }), [founders, query, industry, location, minimumScore, sort]);
  const reset = () => { setQuery(""); setIndustry("All industries"); setLocation("All locations"); setMinimumScore("0"); setSort("best"); };

  return <>
    {!profileAvailable && <div className="mock-note" role="status" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <span>{profileError ? "The saved profile could not be loaded, so founder scores are unavailable." : !profileConfigured ? "Connect Supabase and save a profile to calculate personalized founder matches." : "Save your profile to calculate personalized founder matches."}</span>
      <Link className="btn btn-small" href="/profile">Complete My Profile</Link>
    </div>}
    {profileAvailable && founders[0]?.match.missingSections.length > 0 && <div className="mock-note" role="status" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
      <span>Matches are provisional. Add {founders[0].match.missingSections.join(", ")} to My Profile for a more complete comparison.</span>
      <Link className="btn btn-small" href="/profile">Complete profile</Link>
    </div>}
    <div className="toolbar" style={{ flexWrap: "wrap" }}>
      <div className="searchbox"><Search size={16}/><input aria-label="Search founders, startups, or industries" placeholder="Search founders, startups, or industries..." value={query} onChange={event => setQuery(event.target.value)}/></div>
      <select aria-label="Filter by industry" className="select" value={industry} onChange={event => setIndustry(event.target.value)}><option>All industries</option>{industries.map(value => <option key={value}>{value}</option>)}</select>
      <select aria-label="Filter by location" className="select" value={location} onChange={event => setLocation(event.target.value)}><option>All locations</option>{locations.map(value => <option key={value}>{value}</option>)}</select>
      <select aria-label="Minimum match score" className="select" value={minimumScore} onChange={event => setMinimumScore(event.target.value)}><option value="0">Any match score</option><option value="40">40% or higher</option><option value="60">60% or higher</option><option value="80">80% or higher</option></select>
      <select aria-label="Sort founders" className="select" value={sort} onChange={event => setSort(event.target.value as typeof sort)}><option value="best">Best match</option><option value="startup">Startup name</option><option value="founder">Founder name</option></select>
      <button className="btn" onClick={reset}><SlidersHorizontal size={15}/> Reset</button>
    </div>
    <div className="section-head"><h2>{filtered.length} founder {filtered.length === 1 ? "match" : "matches"}</h2><span style={{ fontSize: 11, color: "#87929b" }}>Scores use saved profile details and sourced company information</span></div>
    {filtered.length ? <div className="grid founder-grid">{filtered.map(({ founder, match }) => <FounderCard key={founder.id} founder={founder} match={match}/>)}</div>
      : <div className="card empty-state"><h3>No founders match those filters</h3><p>Try a lower minimum score, another industry, or reset your filters.</p><button className="btn" onClick={reset}>Reset filters</button></div>}
  </>;
}
