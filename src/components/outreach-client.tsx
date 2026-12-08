"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge, DatabaseNotice, PageHeading } from "@/components/ui";
import type { DirectoryFounder } from "@/lib/directory";
import { isManualOutreachStatus, LOCAL_DRAFTS_KEY, LOCAL_OUTREACH_KEY, outreachFromDraft, type OutreachRecord, type OutreachStatus } from "@/lib/outreach";

type SavedDraft = { id: string; founder_id: string; subject: string; status?: string; created_at?: string; updated_at?: string };
const statusText: Record<OutreachStatus, string> = { draft: "Draft", ready_to_test: "Ready to test", test_sent: "Test sent", replied: "Replied", archived: "Archived" };

export function OutreachClient({ founders, mode, message }: { founders: DirectoryFounder[]; mode: "connected" | "demo" | "fallback"; message: string }) {
  const [records, setRecords] = useState<OutreachRecord[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All statuses");

  const localRecords = useCallback((): OutreachRecord[] => {
    try {
      const drafts = JSON.parse(localStorage.getItem(LOCAL_DRAFTS_KEY) ?? "[]") as SavedDraft[];
      const statuses = JSON.parse(localStorage.getItem(LOCAL_OUTREACH_KEY) ?? "{}") as Record<string, OutreachStatus>;
      const founderById = new Map(founders.map(founder => [founder.id, founder]));
      return drafts.map(draft => {
        const founder = founderById.get(draft.founder_id);
        return outreachFromDraft(draft, statuses[draft.id], founder ? { full_name: founder.name, startup: { name: founder.company } } : null);
      }).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    } catch { return []; }
  }, [founders]);

  useEffect(() => {
    fetch("/api/outreach", { cache: "no-store" }).then(async response => {
      const result = await response.json() as { configured?: boolean; records?: OutreachRecord[]; error?: string };
      if (!response.ok) throw new Error(result.error || "Outreach records could not be loaded.");
      const useDatabase = Boolean(result.configured) && mode === "connected";
      setConfigured(useDatabase);
      setRecords(useDatabase ? result.records ?? [] : localRecords());
    }).catch(error => {
      setConfigured(false); setRecords(localRecords());
      setLoadError(error instanceof Error ? `${error.message} Showing browser-local drafts where available.` : "Showing browser-local drafts where available.");
    });
  }, [localRecords, mode]);

  const rows = useMemo(() => records.filter(record => {
    const text = `${record.founder?.full_name ?? ""} ${record.founder?.startup?.name ?? ""} ${record.draft?.subject ?? ""}`.toLowerCase();
    return text.includes(q.toLowerCase()) && (status === "All statuses" || statusText[record.status] === status);
  }), [records, q, status]);

  async function updateStatus(record: OutreachRecord, next: "replied" | "archived") {
    setBusy(record.email_draft_id); setLoadError("");
    try {
      if (configured) {
        const response = await fetch("/api/outreach", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft_id: record.email_draft_id, status: next }) });
        const result = await response.json() as { record?: OutreachRecord; error?: string };
        if (!response.ok || !result.record) throw new Error(result.error || "Status could not be updated.");
        setRecords(current => current.map(item => item.email_draft_id === record.email_draft_id ? result.record! : item));
      } else {
        const statuses = JSON.parse(localStorage.getItem(LOCAL_OUTREACH_KEY) ?? "{}") as Record<string, OutreachStatus>;
        statuses[record.email_draft_id] = next; localStorage.setItem(LOCAL_OUTREACH_KEY, JSON.stringify(statuses));
        setRecords(current => current.map(item => item.email_draft_id === record.email_draft_id ? { ...item, status: next, updated_at: new Date().toISOString() } : item));
      }
    } catch (error) { setLoadError(error instanceof Error ? error.message : "Status could not be updated."); }
    finally { setBusy(""); }
  }

  return <>
    <PageHeading eyebrow="Draft activity and manually maintained outcomes" title="Outreach tracker" description="Track saved drafts and sandbox tests. Replied and Archived are statuses you maintain yourself; replies are never detected automatically."/>
    <DatabaseNotice mode={mode} message={message}/>
    {configured === false && !loadError && <div className="mock-note">Offline demo records come from saved drafts in this browser. Test sending is unavailable offline. “Test sent” always means sent to the configured sandbox inbox, never to a founder.</div>}
    {loadError && <div role="alert" className="mock-note" style={{ color: "#9a3d35" }}>{loadError}</div>}
    <div className="toolbar"><div className="searchbox"><Search size={16}/><input aria-label="Search outreach" placeholder="Search founder, company, or subject..." value={q} onChange={event => setQ(event.target.value)}/></div><select className="select" value={status} onChange={event => setStatus(event.target.value)} aria-label="Filter by status"><option>All statuses</option>{Object.values(statusText).map(value => <option key={value}>{value}</option>)}</select></div>
    <section className="card"><div className="section-head"><h2>Saved draft activity</h2><span style={{ fontSize: 11, color: "#87929b" }}>{configured === null ? "Loading…" : `${rows.length} records`}</span></div>
      {rows.length ? <div className="table-wrap"><table className="data-table"><thead><tr><th>Founder / startup</th><th>Related draft</th><th>Created</th><th>Last updated</th><th>Status</th><th>Manual status</th></tr></thead><tbody>{rows.map(record => <tr key={record.email_draft_id}>
        <td><Link className="text-link" href={`/founders/${record.founder_id}`}><strong>{record.founder?.full_name ?? "Founder"}</strong><span style={{ display: "block", marginTop: 4 }}>{record.founder?.startup?.name ?? "Startup"}</span></Link></td>
        <td><Link className="text-link" href={`/campaigns?founder=${encodeURIComponent(record.founder_id)}`}>{record.draft?.subject ?? "Open email campaign"}</Link></td>
        <td>{new Date(record.created_at).toLocaleDateString()}</td><td>{new Date(record.updated_at).toLocaleDateString()}</td><td><Badge status={statusText[record.status]}/>{record.status === "test_sent" && <small style={{ display: "block", marginTop: 4, color: "#7d8992" }}>To test inbox only</small>}</td>
        <td><select aria-label={`Manually update ${record.founder?.full_name ?? "outreach"} status`} value="" disabled={busy === record.email_draft_id} onChange={event => { if (isManualOutreachStatus(event.target.value)) void updateStatus(record, event.target.value); }}><option value="">Choose…</option><option value="replied">Mark Replied</option><option value="archived">Archive</option></select></td>
      </tr>)}</tbody></table></div> : <div className="empty-state"><h3>{configured === null ? "Loading outreach records…" : records.length ? "No matching records" : "No saved drafts to track"}</h3><p>{records.length ? "Try a different search or status filter." : "Save an email draft in Email Campaigns to create its tracker record."}</p>{!records.length && <Link className="text-link" href="/campaigns">Open Email Campaigns</Link>}</div>}
    </section>
  </>;
}
