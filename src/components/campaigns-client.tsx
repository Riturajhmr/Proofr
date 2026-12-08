"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, FilePlus2, Mail, Save, Send, Trash2 } from "lucide-react";
import { PageHeading, DatabaseNotice } from "@/components/ui";
import type { ScoredFounder } from "@/lib/matching";
import { LOCAL_DRAFTS_KEY, LOCAL_OUTREACH_KEY } from "@/lib/outreach";

type SavedEmailDraft = { id: string; founder_id: string; subject: string; body: string; status: string; updated_at?: string; local?: boolean };
type TestMode = { available: boolean; recipient: string | null; message: string };

export function CampaignsClient({ founders, initialFounderId, mode, message, profileAvailable }: {
  founders: ScoredFounder[];
  initialFounderId: string | null;
  mode: "connected" | "demo" | "fallback";
  message: string;
  profileAvailable: boolean;
}) {
  const initial = founders.find(row => row.founder.id === initialFounderId) ?? founders[0];
  const [selectedId, setSelectedId] = useState(initial?.founder.id ?? "");
  const selected = founders.find(row => row.founder.id === selectedId);
  const [drafts, setDrafts] = useState<SavedEmailDraft[]>([]);
  const [draftId, setDraftId] = useState("");
  const [databaseConfigured, setDatabaseConfigured] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [testMode, setTestMode] = useState<TestMode>({ available: false, recipient: null, message: "Checking test SMTP setup…" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/email-drafts", { cache: "no-store" }).then(async response => {
      const result = await response.json() as { configured?: boolean; drafts?: SavedEmailDraft[]; testMode?: TestMode; error?: string };
      if (!response.ok) throw new Error(result.error || "Drafts could not be loaded.");
      setDatabaseConfigured(Boolean(result.configured));
      const configuredTestMode = result.testMode ?? { available: false, recipient: null, message: "Test sending is unavailable." };
      setTestMode(mode === "connected" ? configuredTestMode : { available: false, recipient: null, message: "Connect the saved Supabase directory to enable test sending." });
      if (result.configured) setDrafts(result.drafts ?? []);
      else {
        try { setDrafts(JSON.parse(localStorage.getItem(LOCAL_DRAFTS_KEY) ?? "[]") as SavedEmailDraft[]); }
        catch { setDrafts([]); }
      }
    }).catch(cause => setError(cause instanceof Error ? cause.message : "Drafts could not be loaded."));
  }, [mode]);

  const matchReasons = selected?.match.reasons.slice(0, 3) ?? [];

  function startNew() {
    setDraftId(""); setSubject(""); setBody(""); setError(""); setNotice("New blank draft. Generate a personalized version or write your own.");
  }

  async function generate() {
    if (!selected) return;
    setBusy("generate"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/email-drafts/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ founder_id: selected.founder.id }) });
      const result = await response.json() as { draft?: { subject: string; body: string }; reasons?: { category: string; text: string }[]; error?: string };
      if (!response.ok || !result.draft) throw new Error(result.error || "The draft could not be generated.");
      setDraftId(""); setSubject(result.draft.subject); setBody(result.draft.body);
      setNotice("Personalized draft generated from your saved profile and sourced founder/company details. Review and edit it before saving.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The draft could not be generated."); }
    finally { setBusy(""); }
  }

  function persistLocal(draft: SavedEmailDraft) {
    const next = [draft, ...drafts.filter(item => item.id !== draft.id)];
    localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(next)); setDrafts(next);
  }

  async function saveDraft() {
    if (!selected || !subject.trim() || !body.trim()) { setError("Choose a founder and enter a subject and message first."); return; }
    setBusy("save"); setError(""); setNotice("");
    try {
      const local = !databaseConfigured || mode !== "connected";
      if (local) {
        const id = draftId || crypto.randomUUID();
        persistLocal({ id, founder_id: selected.founder.id, subject: subject.trim(), body: body.trim(), status: "ready", updated_at: new Date().toISOString(), local: true });
        let statuses: Record<string, string> = {};
        try { statuses = JSON.parse(localStorage.getItem(LOCAL_OUTREACH_KEY) ?? "{}") as Record<string, string>; } catch { /* Reset malformed preview-only status data. */ }
        if (!statuses[id]) statuses[id] = "ready_to_test";
        localStorage.setItem(LOCAL_OUTREACH_KEY, JSON.stringify(statuses));
        setDraftId(id); setNotice("Draft saved in this browser only (local demo mode). It has not been sent.");
      } else {
        const response = await fetch("/api/email-drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...(draftId ? { draft_id: draftId } : {}), founder_id: selected.founder.id, subject, body }) });
        const result = await response.json() as { draft?: SavedEmailDraft; error?: string };
        if (!response.ok || !result.draft) throw new Error(result.error || "Draft could not be saved.");
        setDraftId(result.draft.id); setDrafts(current => [result.draft!, ...current.filter(item => item.id !== result.draft!.id)]);
        setNotice("Draft saved to the demo profile in Supabase. It has not been sent.");
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Draft could not be saved."); }
    finally { setBusy(""); }
  }

  async function deleteDraft() {
    if (!draftId) return;
    setBusy("delete"); setError(""); setNotice("");
    try {
      const draft = drafts.find(item => item.id === draftId);
      if (draft?.local) {
        const next = drafts.filter(item => item.id !== draftId); localStorage.setItem(LOCAL_DRAFTS_KEY, JSON.stringify(next)); setDrafts(next);
        let statuses: Record<string, string> = {};
        try { statuses = JSON.parse(localStorage.getItem(LOCAL_OUTREACH_KEY) ?? "{}") as Record<string, string>; } catch { /* Reset malformed preview-only status data. */ }
        delete statuses[draftId]; localStorage.setItem(LOCAL_OUTREACH_KEY, JSON.stringify(statuses));
      } else {
        const response = await fetch("/api/email-drafts", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft_id: draftId }) });
        const result = await response.json() as { error?: string };
        if (!response.ok) throw new Error(result.error || "Draft could not be deleted.");
        setDrafts(current => current.filter(item => item.id !== draftId));
      }
      setDraftId(""); setSubject(""); setBody(""); setNotice("Draft deleted.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Draft could not be deleted."); }
    finally { setBusy(""); }
  }

  async function sendTest() {
    if (!draftId || !testMode.available || !testMode.recipient || drafts.find(item => item.id === draftId)?.local) return;
    if (!window.confirm(`Test mode — emails are sent only to your configured test inbox. Send this saved draft to ${testMode.recipient}? It will not be sent to ${selected?.founder.name ?? "the founder"}.`)) return;
    setBusy("send"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/email-drafts/send-test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft_id: draftId }) });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "Sandbox test send failed.");
      setNotice(result.message || `Test email sent to ${testMode.recipient}.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Sandbox test send failed."); }
    finally { setBusy(""); }
  }

  function loadDraft(id: string) {
    const draft = drafts.find(item => item.id === id);
    if (!draft) return;
    setDraftId(draft.id); setSelectedId(draft.founder_id); setSubject(draft.subject); setBody(draft.body); setError(""); setNotice("");
  }

  return <>
    <PageHeading eyebrow="Thoughtful introductions" title="Email campaigns" description="Create and review personalized drafts. Test sending is restricted to your configured sandbox inbox." action={<button className="btn btn-primary" onClick={startNew}><FilePlus2 size={15}/> New draft</button>}/>
    <DatabaseNotice mode={mode} message={message}/>
    <div className="mock-note" role="status" style={{ color: "#725718", borderColor: "#ecdca9", background: "#fffcf2" }}><strong>Test mode — emails are sent only to your configured test inbox.</strong>{testMode.available && testMode.recipient ? <span style={{ display: "block", marginTop: 5 }}>Configured inbox: <strong>{testMode.recipient}</strong></span> : <span style={{ display: "block", marginTop: 5 }}>{testMode.message}</span>}</div>
    {!profileAvailable && <div className="mock-note" role="status">Save your profile details before generating a personalized email. <Link className="text-link" href="/profile">Open My Profile</Link></div>}
    {error && <div className="mock-note" role="alert" style={{ color: "#9a3d35", borderColor: "#f0c7c3", background: "#fff8f7" }}><AlertCircle size={14} style={{ display: "inline", verticalAlign: "-3px", marginRight: 6 }}/>{error}</div>}
    {notice && <div className="mock-note" role="status" style={{ color: "#168060", borderColor: "#b8ddcf" }}>{notice}</div>}

    <div className="grid two-col">
      <section className="card"><div className="section-head"><h2>Saved drafts</h2><span style={{ fontSize: 11, color: "#86919a" }}>{drafts.length} total</span></div>
        {drafts.length ? <div className="fields" style={{ display: "grid", gap: 8 }}>{drafts.map(draft => {
          const founder = founders.find(row => row.founder.id === draft.founder_id)?.founder;
          return <button key={draft.id} className="btn" style={{ justifyContent: "space-between", textAlign: "left", background: draft.id === draftId ? "#f0f7f4" : "white" }} onClick={() => loadDraft(draft.id)}><span><strong style={{ display: "block" }}>{draft.subject}</strong><small style={{ color: "#7d8992" }}>{founder?.name ?? "Founder"} · {founder?.company ?? "Startup"}{draft.local ? " · local" : ""}</small></span><span className="tag">Draft</span></button>;
        })}</div> : <div className="empty-state"><h3>No saved drafts yet</h3><p>Choose a founder, generate or write a draft, then save it.</p></div>}
      </section>

      <section className="card"><div className="section-head"><h2>{draftId ? "Edit draft" : "Email composer"}</h2>{draftId && <button className="btn btn-small" onClick={deleteDraft} disabled={Boolean(busy)}><Trash2 size={13}/> Delete</button>}</div>
        {selected ? <div className="fields" style={{ display: "grid", gap: 14 }}>
          <div className="field"><label htmlFor="founder-choice">Founder and startup</label><select id="founder-choice" value={selectedId} onChange={event => { setSelectedId(event.target.value); setDraftId(""); setSubject(""); setBody(""); setNotice(""); setError(""); }} aria-label="Select founder">{founders.map(row => <option key={row.founder.id} value={row.founder.id}>{row.founder.name} · {row.founder.company}</option>)}</select></div>
          <div className="mock-note" style={{ margin: 0 }}><strong>{selected.founder.role} · {selected.founder.company}</strong><p style={{ margin: "5px 0 0" }}>{selected.founder.description}</p><Link className="text-link" href={`/founders/${selected.founder.id}`}>View founder profile</Link></div>
          <div className="field"><label>Personalization context</label>{matchReasons.length ? <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11, color: "#63717a", display: "grid", gap: 5 }}>{matchReasons.map((reason, index) => <li key={`${reason.category}-${index}`}>{reason.text}</li>)}</ul> : <p style={{ margin: 0, color: "#7d8992", fontSize: 11 }}>No saved profile match reasons are available yet.</p>}</div>
          <button className="btn" onClick={generate} disabled={busy === "generate" || !profileAvailable}><Mail size={14}/>{busy === "generate" ? "Generating…" : "Generate draft"}</button>
          <div className="field"><label htmlFor="email-subject">Subject</label><input id="email-subject" value={subject} onChange={event => setSubject(event.target.value)} maxLength={180} placeholder="Email subject"/></div>
          <div className="field"><label htmlFor="email-body">Message</label><textarea id="email-body" value={body} onChange={event => setBody(event.target.value)} maxLength={12000} rows={13} placeholder="Generate a draft or write your own. Nothing is sent when you save."/></div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}><button className="btn btn-primary" onClick={saveDraft} disabled={Boolean(busy)}><Save size={14}/>{busy === "save" ? "Saving…" : "Save draft"}</button><button className="btn" onClick={sendTest} disabled={!testMode.available || !draftId || Boolean(busy) || Boolean(drafts.find(draft => draft.id === draftId)?.local)}><Send size={14}/>{busy === "send" ? "Sending to test inbox…" : "Send test email"}</button></div>
          {!testMode.available && <p style={{ color: "#7d8992", fontSize: 11, margin: 0 }}>{testMode.message}</p>}
          {testMode.available && !draftId && <p style={{ color: "#7d8992", fontSize: 11, margin: 0 }}>Save this draft to Supabase before sending a test.</p>}
        </div> : <div className="empty-state"><h3>No founder records</h3><p>Connect Supabase and apply the existing directory migration, or load the local preview records.</p></div>}
      </section>
    </div>
  </>;
}
