"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, Mail, Send, Users } from "lucide-react";
import { DatabaseNotice, PageHeading } from "@/components/ui";
import type { OutreachRecord } from "@/lib/outreach";
import { LOCAL_DRAFTS_KEY, LOCAL_OUTREACH_KEY, outreachFromDraft } from "@/lib/outreach";

type Draft = { id: string; founder_id: string; subject: string; status?: string; created_at?: string; updated_at?: string };
export function DashboardClient({ founderCount, matchingCount, profileAvailable, mode, message }: {
  founderCount: number; matchingCount: number | null; profileAvailable: boolean;
  mode: "connected" | "demo" | "fallback"; message: string;
}) {
  const [draftCount, setDraftCount] = useState<number | null>(null);
  const [testSentCount, setTestSentCount] = useState<number | null>(null);
  const [recent, setRecent] = useState<OutreachRecord[]>([]);
  const [storageNote, setStorageNote] = useState("Loading saved outreach data…");
  useEffect(() => {
    fetch("/api/outreach", { cache: "no-store" }).then(async response => {
      const result = await response.json() as { configured?: boolean; records?: OutreachRecord[]; draftsCount?: number | null; testSentCount?: number | null; error?: string };
      if (!response.ok) throw new Error(result.error || "Saved outreach data is unavailable.");
      if (result.configured && mode === "connected") {
        setDraftCount(result.draftsCount ?? null); setTestSentCount(result.testSentCount ?? null); setRecent(result.records ?? []); setStorageNote("Live Supabase records");
      } else {
        const drafts = JSON.parse(localStorage.getItem(LOCAL_DRAFTS_KEY) ?? "[]") as Draft[];
        const statuses = JSON.parse(localStorage.getItem(LOCAL_OUTREACH_KEY) ?? "{}") as Record<string, OutreachRecord["status"]>;
        const records = drafts.map(draft => outreachFromDraft(draft, statuses[draft.id]));
        setDraftCount(drafts.length); setRecent(records.slice(0, 5)); setTestSentCount(null);
        setStorageNote("Browser-local demo drafts; no offline test sends");
      }
    }).catch(() => {
      try {
        const drafts = JSON.parse(localStorage.getItem(LOCAL_DRAFTS_KEY) ?? "[]") as Draft[];
        const statuses = JSON.parse(localStorage.getItem(LOCAL_OUTREACH_KEY) ?? "{}") as Record<string, OutreachRecord["status"]>;
        setDraftCount(drafts.length); setRecent(drafts.map(draft => outreachFromDraft(draft, statuses[draft.id])).slice(0, 5));
      } catch { setDraftCount(null); }
      setTestSentCount(null); setStorageNote("Supabase data unavailable; showing browser-local drafts where available");
    });
  }, [mode]);

  const metrics = [
    { label: "Total founders", value: String(founderCount), note: mode === "connected" ? "Saved directory" : "Available directory records", icon: Building2 },
    { label: "Matching founders", value: matchingCount === null ? "—" : String(matchingCount), note: profileAvailable ? "Profile has a positive match score" : "Save your profile to calculate matches", icon: Users },
    { label: "Saved email drafts", value: draftCount === null ? "—" : String(draftCount), note: storageNote, icon: Mail },
    { label: "Test emails sent", value: testSentCount === null ? "—" : String(testSentCount), note: testSentCount === null ? "Requires configured Supabase test-send records" : "Delivered to configured test inbox only", icon: Send },
  ];

  return <>
    <PageHeading eyebrow="ReachForge overview" title="Your founder discovery workspace" description="Review your profile matches and test-only email activity." action={<Link href="/discover" className="btn btn-primary"><Users size={15}/> Discover founders</Link>}/>
    <DatabaseNotice mode={mode} message={message}/>
    <div className="grid stats-grid">{metrics.map(metric => <div className="card stat-card" key={metric.label}><div className="stat-top"><span>{metric.label}</span><span className="stat-icon"><metric.icon size={16}/></span></div><div className="stat-value">{metric.value}</div><div className="stat-note">{metric.note}</div></div>)}</div>
    <div className="grid two-col"><section className="card"><div className="section-head"><h2>Recent draft activity</h2><Link href="/outreach" className="text-link">View tracker <ArrowRight size={13} style={{ display: "inline", verticalAlign: "-2px" }}/></Link></div>
      {recent.length ? <div className="activity-list">{recent.map(record => <Link className="activity-row" href={`/founders/${record.founder_id}`} key={record.email_draft_id}><span className="activity-dot" style={{ background: record.status === "test_sent" ? "#46a98b" : "#b6bec5" }}/><div className="activity-main"><strong>{record.status.replaceAll("_", " ")} · {record.founder?.startup?.name ?? "Saved draft"}</strong><span>{record.draft?.subject ?? "Open founder profile"}</span></div><span className="activity-time">{new Date(record.updated_at).toLocaleDateString()}</span></Link>)}</div> : <div className="empty-state"><h3>No saved draft activity</h3><p>Save a draft in Email Campaigns to see it here.</p><Link className="text-link" href="/campaigns">Open Email Campaigns</Link></div>}
    </section><section className="card"><div className="section-head"><h2>Next steps</h2></div><div className="activity-list"><Link className="activity-row" href="/profile"><span className="activity-dot"/><div className="activity-main"><strong>{profileAvailable ? "Review your profile" : "Complete My Profile"}</strong><span>Profile details power your explainable founder matches.</span></div><ArrowRight size={14}/></Link><Link className="activity-row" href="/discover"><span className="activity-dot"/><div className="activity-main"><strong>Explore founder matches</strong><span>Review match scores and the profile evidence behind them.</span></div><ArrowRight size={14}/></Link></div></section></div>
  </>;
}
