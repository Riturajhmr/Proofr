"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, FileUp, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { PageHeading } from "@/components/ui";
import { EMPTY_PROFILE, type EducationRecord, type ExperienceRecord, type ProfileDraft, type ProjectRecord } from "@/lib/profile";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
type ProfileResponse = { configured?: boolean; profile?: ProfileDraft; error?: string };

function Field({ label, value, onChange, placeholder, multiline = false, type = "text" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; multiline?: boolean; type?: string }) {
  return <div className="field"><label>{label}</label>{multiline
    ? <textarea value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} />
    : <input type={type} value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} />}</div>;
}

export default function Profile() {
  const [profile, setProfile] = useState<ProfileDraft>(EMPTY_PROFILE);
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fileName, setFileName] = useState("");
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [editedSections, setEditedSections] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/profile", { cache: "no-store" }).then(async response => {
      const result = await response.json() as ProfileResponse;
      if (!response.ok) throw new Error(result.error || "The saved profile could not be loaded.");
      setConfigured(Boolean(result.configured));
      if (result.profile) setProfile({ ...EMPTY_PROFILE, ...result.profile });
      if (result.error) setError(result.error);
    }).catch(() => setError("The saved profile could not be loaded. You can still edit a profile draft."))
      .finally(() => setLoading(false));
  }, []);

  const completion = useMemo(() => {
    const checks = [Boolean(profile.full_name), Boolean(profile.email), profile.education.length > 0, profile.experience.length > 0, profile.skills.length > 0, profile.projects.length > 0, profile.professional_interests.length > 0];
    return Math.round(checks.filter(Boolean).length / checks.length * 100);
  }, [profile]);

  function update<K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) {
    setProfile(current => ({ ...current, [key]: value }));
    setEditedSections(current => current.includes(key) ? current : [...current, key]);
    setSaved(false);
  }

  async function handleFile(file?: File) {
    if (!file) return;
    setError(""); setNotice(""); setSaved(false);
    if (file.size > MAX_FILE_SIZE) { setError("The PDF is larger than 5 MB. Choose a smaller file."); return; }
    if (file.size === 0) { setError("This PDF is empty. Choose a text-based resume PDF."); return; }
    if (file.type && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) { setError("Only PDF resumes are supported."); return; }
    setFileName(file.name); setProcessing(true);
    try {
      const formData = new FormData(); formData.set("file", file);
      const response = await fetch("/api/profile/extract", { method: "POST", body: formData });
      const result = await response.json() as { profile?: ProfileDraft; notice?: string; error?: string };
      if (!response.ok || !result.profile) throw new Error(result.error || "Resume processing failed. Please try a different PDF.");
      setProfile({ ...EMPTY_PROFILE, ...result.profile });
      setEditedSections([]);
      setNotice(result.notice || "Resume processed. Review the fields and edit anything that needs correction.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Resume processing failed. Please try again.");
    } finally { setProcessing(false); }
  }

  async function saveProfile() {
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) });
      const result = await response.json() as ProfileResponse & { saved?: boolean };
      if (!response.ok) throw new Error(result.error || "Profile save failed.");
      if (result.profile) setProfile({ ...EMPTY_PROFILE, ...result.profile });
      setSaved(Boolean(result.saved));
      setNotice("Your profile has been saved to the demo database.");
      setEditedSections([]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Profile save failed. Please try again."); }
    finally { setSaving(false); }
  }

  function sourceLabel(key: string) {
    if (editedSections.includes(key)) return "Manually edited";
    if (profile.extraction_source === "ollama") return "AI extracted · review this";
    if (profile.extraction_source === "fallback") return "Basic extraction · review this";
    return "Manual entry";
  }

  function updateRow<T, K extends keyof T>(rows: T[], index: number, key: K, value: T[K], setter: (rows: T[]) => void) {
    setter(rows.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
  }

  return <>
    <PageHeading eyebrow="Your story, your next step" title="My profile" description="Review your resume details and keep your introduction up to date." action={<button className="btn btn-primary" onClick={saveProfile} disabled={saving || loading}><Save size={15}/>{saving ? "Saving…" : saved ? "Saved" : "Save profile"}</button>} />
    {error && <div role="alert" className="mock-note" style={{ color: "#9a3d35", borderColor: "#f0c7c3", background: "#fff8f7", display: "flex", gap: 8, alignItems: "center" }}><AlertCircle size={16}/>{error}</div>}
    {notice && <div role="status" className="mock-note" style={{ color: "#276b57", borderColor: "#cce5da", background: "#f4fbf7" }}>{notice}</div>}
    {!configured && !loading && <div className="mock-note">Demo profile · Configure Supabase and apply the Phase 3 migration to enable persistent profile saving. Authentication is not implemented; this demo uses one shared profile.</div>}

    <section className="card form-section">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", marginBottom: 12 }}><h2 style={{ margin: 0 }}>Profile completion</h2><strong style={{ color: "var(--green)" }}>{completion}%</strong></div>
      <div style={{ height: 8, borderRadius: 9, background: "#edf1f2", overflow: "hidden" }}><div style={{ width: `${completion}%`, height: "100%", background: "var(--green)", transition: "width .2s" }}/></div>
      <p style={{ color: "var(--muted)", fontSize: 11, margin: "9px 0 0" }}>Complete your contact details, background, skills, projects, and interests.</p>
    </section>

    <section className="card form-section">
      <h2>Resume</h2>
      <label className="upload-box" htmlFor="resume-file" style={{ cursor: processing ? "wait" : "pointer" }}>
        <span className="upload-icon">{processing ? <LoaderCircle size={18} className="spin"/> : <FileUp size={18}/>}</span>
        <span><strong>{fileName || "Upload your resume"}</strong><p>PDF only · Max 5 MB · Processed temporarily; the PDF itself is not stored</p></span>
        <span className="btn btn-small" style={{ marginLeft: "auto" }}>{processing ? "Processing…" : fileName ? "Replace PDF" : "Choose PDF"}</span>
        <input ref={inputRef} id="resume-file" type="file" accept="application/pdf,.pdf" disabled={processing} onChange={event => { void handleFile(event.target.files?.[0]); event.currentTarget.value = ""; }}/>
      </label>
      <p style={{ color: "var(--muted)", fontSize: 11, margin: "10px 0 0" }}>Processing status: {processing ? "Extracting resume text and preparing a draft…" : fileName ? "Processed in memory; editable draft ready." : "Waiting for a PDF."}</p>
      {profile.resume_text && <details style={{ marginTop: 12 }}><summary style={{ cursor: "pointer", color: "var(--muted)", fontSize: 11 }}>Review extracted resume text</summary><textarea aria-label="Extracted resume text" value={profile.resume_text} onChange={event => update("resume_text", event.target.value)} style={{ marginTop: 10, width: "100%", minHeight: 140 }}/></details>}
    </section>

    <section className="card form-section"><h2>Personal information <small style={{ color: "var(--muted)", fontWeight: 400 }}>{sourceLabel("full_name")}</small></h2><div className="form-grid">
      <Field label="Full name" value={profile.full_name} onChange={value => update("full_name", value)} placeholder="Your full name"/>
      <Field label="Email address" value={profile.email} onChange={value => update("email", value)} placeholder="you@example.com" type="email"/>
    </div></section>

    <div className="grid two-col">
      <section className="card form-section"><h2>Education <small style={{ color: "var(--muted)", fontWeight: 400 }}>{sourceLabel("education")}</small></h2><div className="fields">
        {profile.education.map((record: EducationRecord, index) => <div key={index} className="fields" style={{ paddingBottom: 14, borderBottom: "1px solid var(--line)" }}>
          <Field label="Institution" value={record.institution} onChange={value => updateRow(profile.education, index, "institution", value, rows => update("education", rows as EducationRecord[]))}/>
          <div className="form-grid"><Field label="Degree" value={record.degree} onChange={value => updateRow(profile.education, index, "degree", value, rows => update("education", rows as EducationRecord[]))}/><Field label="Field of study" value={record.field_of_study} onChange={value => updateRow(profile.education, index, "field_of_study", value, rows => update("education", rows as EducationRecord[]))}/></div>
          <Field label="Graduation year" value={record.graduation_year} onChange={value => updateRow(profile.education, index, "graduation_year", value, rows => update("education", rows as EducationRecord[]))}/>
          <button className="btn btn-small" onClick={() => update("education", profile.education.filter((_, i) => i !== index))}><Trash2 size={14}/> Remove</button>
        </div>)}
        <button className="btn btn-small" onClick={() => update("education", [...profile.education, { institution: "", degree: "", field_of_study: "", graduation_year: "" }])}><Plus size={14}/> Add education</button>
      </div></section>

      <section className="card form-section"><h2>Work experience <small style={{ color: "var(--muted)", fontWeight: 400 }}>{sourceLabel("experience")}</small></h2><div className="fields">
        {profile.experience.map((record: ExperienceRecord, index) => <div key={index} className="fields" style={{ paddingBottom: 14, borderBottom: "1px solid var(--line)" }}>
          <div className="form-grid"><Field label="Job title" value={record.job_title} onChange={value => updateRow(profile.experience, index, "job_title", value, rows => update("experience", rows as ExperienceRecord[]))}/><Field label="Company" value={record.company_name} onChange={value => updateRow(profile.experience, index, "company_name", value, rows => update("experience", rows as ExperienceRecord[]))}/></div>
          <Field label="Duration" value={record.duration} onChange={value => updateRow(profile.experience, index, "duration", value, rows => update("experience", rows as ExperienceRecord[]))} placeholder="e.g. Jan 2023 – present"/>
          <Field label="Description" value={record.description} onChange={value => updateRow(profile.experience, index, "description", value, rows => update("experience", rows as ExperienceRecord[]))} multiline/>
          <button className="btn btn-small" onClick={() => update("experience", profile.experience.filter((_, i) => i !== index))}><Trash2 size={14}/> Remove</button>
        </div>)}
        <button className="btn btn-small" onClick={() => update("experience", [...profile.experience, { company_name: "", job_title: "", duration: "", description: "" }])}><Plus size={14}/> Add experience</button>
      </div></section>

      <section className="card form-section"><h2>Technical skills <small style={{ color: "var(--muted)", fontWeight: 400 }}>{sourceLabel("skills")}</small></h2><Field label="Skills, separated by commas" value={profile.skills.join(", ")} onChange={value => update("skills", [...new Set(value.split(",").map(skill => skill.trim()).filter(Boolean))])} placeholder="e.g. TypeScript, React, SQL"/></section>

      <section className="card form-section"><h2>Projects <small style={{ color: "var(--muted)", fontWeight: 400 }}>{sourceLabel("projects")}</small></h2><div className="fields">
        {profile.projects.map((record: ProjectRecord, index) => <div key={index} className="fields" style={{ paddingBottom: 14, borderBottom: "1px solid var(--line)" }}>
          <Field label="Project name" value={record.project_name} onChange={value => updateRow(profile.projects, index, "project_name", value, rows => update("projects", rows as ProjectRecord[]))}/>
          <Field label="Description" value={record.description} onChange={value => updateRow(profile.projects, index, "description", value, rows => update("projects", rows as ProjectRecord[]))} multiline/>
          <Field label="Technologies" value={record.technologies.join(", ")} onChange={value => updateRow(profile.projects, index, "technologies", value.split(",").map(item => item.trim()).filter(Boolean), rows => update("projects", rows as ProjectRecord[]))}/>
          <button className="btn btn-small" onClick={() => update("projects", profile.projects.filter((_, i) => i !== index))}><Trash2 size={14}/> Remove</button>
        </div>)}
        <button className="btn btn-small" onClick={() => update("projects", [...profile.projects, { project_name: "", description: "", technologies: [] }])}><Plus size={14}/> Add project</button>
      </div></section>

      <section className="card form-section"><h2>Professional interests <small style={{ color: "var(--muted)", fontWeight: 400 }}>{sourceLabel("professional_interests")}</small></h2><Field label="Industries and roles, separated by commas" value={profile.professional_interests.join(", ")} onChange={value => update("professional_interests", value.split(",").map(item => item.trim()).filter(Boolean))} placeholder="e.g. Fintech, product design"/></section>
    </div>
    <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}><button className="btn btn-primary" onClick={saveProfile} disabled={saving || loading}>{saved ? <Check size={15}/> : <Save size={15}/>} {saving ? "Saving…" : saved ? "Saved" : "Save profile"}</button></div>
  </>;
}
