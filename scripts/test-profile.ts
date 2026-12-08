import assert from "node:assert/strict";
import { POST as extractResume } from "../src/app/api/profile/extract/route";
import { GET as loadProfile, POST as saveProfile } from "../src/app/api/profile/route";

function pdf(lines: string[]) {
  const commands = lines.map((line, index) => `BT /F1 12 Tf 40 ${760 - index * 18} Td (${line.replace(/[\\()]/g, "\\$&")}) Tj ET`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(commands)} >>\nstream\n${commands}\nendstream`,
  ];
  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(output)); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(output);
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([output], { type: "application/pdf" });
}

function uploadRequest(blob: Blob, filename = "resume.pdf", type = "application/pdf") {
  const form = new FormData(); form.set("file", new File([blob], filename, { type }));
  return new Request("http://localhost/api/profile/extract", { method: "POST", body: form });
}

async function main() {
  const validPdf = pdf(["Alex Sharma", "alex.sharma@example.com", "Skills: TypeScript, React, SQL"]);
  const validResponse = await extractResume(uploadRequest(validPdf));
  const validResult = await validResponse.json() as { profile?: { full_name: string; email: string; skills: string[]; resume_text: string; extraction_source: string }; notice?: string };
  assert.equal(validResponse.status, 200);
  assert.equal(validResult.profile?.full_name, "Alex Sharma");
  assert.equal(validResult.profile?.email, "alex.sharma@example.com");
  assert.ok(validResult.profile?.skills.includes("TypeScript"));
  assert.match(validResult.profile?.resume_text ?? "", /alex\.sharma@example\.com/);
  assert.equal(validResult.profile?.extraction_source, "fallback");

  const originalFetch = globalThis.fetch;
  process.env.OLLAMA_URL = "http://127.0.0.1:11434";
  globalThis.fetch = async () => Response.json({ response: JSON.stringify({
    full_name: "Alex Sharma", email: "alex.sharma@example.com", education: [{ institution: "PES University", degree: "B.Tech", field_of_study: "Computer Science", graduation_year: "2025" }],
    experience: [], skills: ["TypeScript", "React"], projects: [{ project_name: "Demo", description: "Built an app", technologies: ["React"] }], professional_interests: ["Product engineering"],
  }) });
  try {
    const aiResponse = await extractResume(uploadRequest(validPdf));
    const aiResult = await aiResponse.json() as { profile?: { extraction_source: string; education: unknown[]; projects: unknown[] } };
    assert.equal(aiResponse.status, 200);
    assert.equal(aiResult.profile?.extraction_source, "ollama");
    assert.equal(aiResult.profile?.education.length, 1);
    assert.equal(aiResult.profile?.projects.length, 1);
  } finally { globalThis.fetch = originalFetch; }

  const invalid = await extractResume(uploadRequest(new Blob(["not a pdf"]), "resume.pdf", "application/pdf"));
  assert.equal(invalid.status, 415);
  const emptyPdf = await extractResume(uploadRequest(pdf([])));
  assert.equal(emptyPdf.status, 422);
  assert.match((await emptyPdf.json()).error, /No readable text/);
  const huge = await extractResume(uploadRequest(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)])));
  assert.equal(huge.status, 413);

  process.env.SUPABASE_URL = "https://demo.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "server-only-test-key";
  let savedPayload: Record<string, unknown> | undefined;
  globalThis.fetch = async (input, init) => {
    if (String(input).includes("user_profiles?")) return Response.json([{ full_name: "Saved User", email: "saved@example.com", education_records: [{ institution: "Test University" }], experience_records: [], projects: [], professional_interests: "Fintech", resume_text: "saved resume" }]);
    if (String(input).includes("user_skills?")) return Response.json([{ skill_name: "SQL" }]);
    savedPayload = JSON.parse(String(init?.body)).profile_payload as Record<string, unknown>;
    return Response.json(null);
  };
  try {
    const loaded = await loadProfile();
    const loadedResult = await loaded.json() as { configured: boolean; profile: { full_name: string; skills: string[]; education: { institution: string }[] } };
    assert.equal(loadedResult.configured, true);
    assert.equal(loadedResult.profile.full_name, "Saved User");
    assert.deepEqual(loadedResult.profile.skills, ["SQL"]);
    assert.equal(loadedResult.profile.education[0]?.institution, "Test University");
    const saveResponse = await saveProfile(new Request("http://localhost/api/profile", {
      method: "POST", headers: { origin: "http://localhost", "content-type": "application/json" },
      body: JSON.stringify({ full_name: "Alex Sharma", email: "alex@example.com", education: [], experience: [], skills: ["TypeScript", "SQL", "TypeScript"], projects: [], professional_interests: [], resume_text: "Resume text", extraction_source: "manual" }),
    }));
    assert.equal(saveResponse.status, 200);
    assert.deepEqual(savedPayload?.skills, ["TypeScript", "SQL"]);
    assert.equal(savedPayload?.id, "00000000-0000-4000-8000-000000000001");
  } finally {
    globalThis.fetch = originalFetch;
  }
  if (process.env.PROFILE_API_URL) {
    const base = process.env.PROFILE_API_URL;
    const before = await fetch(`${base}/api/profile`, { cache: "no-store" });
    assert.equal(before.status, 200);
    const multipart = new FormData(); multipart.set("file", new File([validPdf], "resume.pdf", { type: "application/pdf" }));
    const extracted = await fetch(`${base}/api/profile/extract`, { method: "POST", body: multipart });
    assert.equal(extracted.status, 200, JSON.stringify(await extracted.clone().json()));
    const draft = (await extracted.json() as { profile: Record<string, unknown> }).profile;
    const persisted = await fetch(`${base}/api/profile`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...draft, full_name: "Alex S. (edited)", skills: ["TypeScript", "SQL", "TypeScript"], education: [{ institution: "PES University", degree: "B.Tech", field_of_study: "Computer Science", graduation_year: "2025" }], projects: [{ project_name: "Profile app", description: "An edited manual project", technologies: ["React"] }], professional_interests: ["Product engineering"] }) });
    assert.equal(persisted.status, 200);
    const reloaded = await fetch(`${base}/api/profile`, { cache: "no-store" });
    const saved = await reloaded.json() as { profile: { full_name: string; skills: string[]; resume_text: string; education: { institution: string }[]; projects: { project_name: string }[] } };
    assert.equal(saved.profile.full_name, "Alex S. (edited)");
    assert.equal(saved.profile.skills.filter(skill => skill === "TypeScript").length, 1);
    assert.match(saved.profile.resume_text, /alex\.sharma@example\.com/);
    assert.equal(saved.profile.education[0]?.institution, "PES University");
    assert.equal(saved.profile.projects[0]?.project_name, "Profile app");
    console.log("Supabase profile persistence passed: profile reload, extracted text, and deduplicated skills.");
  }
  console.log("Profile checks passed: PDF extraction, invalid and empty PDFs, size limit, Ollama fallback, save payload, and duplicate-skill prevention.");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
