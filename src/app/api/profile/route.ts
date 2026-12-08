import { DEMO_PROFILE_ID, normalizeProfile, type ProfileDraft } from "@/lib/profile";
import { blankDemoProfile, loadDemoProfile, profileDatabaseConfig } from "@/lib/profile-store";

export const runtime = "nodejs";

function headers(key: string) {
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
}

export async function GET() {
  const config = profileDatabaseConfig();
  if (!config) return Response.json({ configured: false, profile: blankDemoProfile });
  try {
    const saved = await loadDemoProfile();
    return Response.json({ configured: saved.configured, profile: saved.profile ? { ...saved.profile, id: DEMO_PROFILE_ID } : blankDemoProfile });
  } catch {
    return Response.json({ configured: true, error: "The saved profile could not be loaded. Check the profile migration and Supabase connection." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) {
    return Response.json({ error: "Cross-origin profile updates are not allowed." }, { status: 403 });
  }
  const config = profileDatabaseConfig();
  if (!config) return Response.json({ error: "Database saving is unavailable. Configure Supabase and apply the profile migration to enable Save Profile." }, { status: 503 });
  let input: Partial<ProfileDraft>;
  try { input = await request.json() as Partial<ProfileDraft>; }
  catch { return Response.json({ error: "Profile data could not be read." }, { status: 400 }); }
  if (typeof input.full_name !== "string" || typeof input.email !== "string" || !Array.isArray(input.skills) ||
      !Array.isArray(input.education) || !Array.isArray(input.experience) || !Array.isArray(input.projects) ||
      !Array.isArray(input.professional_interests) || typeof input.resume_text !== "string") {
    return Response.json({ error: "Some profile fields are missing or invalid. Review the form and try again." }, { status: 400 });
  }
  if (input.resume_text.length > 120_000 || JSON.stringify(input).length > 180_000) {
    return Response.json({ error: "The profile is too large to save. Please shorten the resume text." }, { status: 413 });
  }
  const profile = normalizeProfile(input, input.resume_text, input.extraction_source ?? "manual");
  const payload = {
    id: DEMO_PROFILE_ID,
    full_name: profile.full_name.slice(0, 160),
    email: profile.email.slice(0, 254),
    education_records: profile.education,
    experience_records: profile.experience,
    projects: profile.projects,
    skills: [...new Set(profile.skills.map(skill => skill.trim()).filter(Boolean))],
    professional_interests: profile.professional_interests.join(", "),
    resume_text: profile.resume_text,
  };
  try {
    const response = await fetch(`${config.url}/rest/v1/rpc/save_demo_profile`, {
      method: "POST", headers: headers(config.key), body: JSON.stringify({ profile_payload: payload }), cache: "no-store",
    });
    if (!response.ok) throw new Error("Profile save rejected.");
    return Response.json({ saved: true, profile: { ...profile, id: DEMO_PROFILE_ID } });
  } catch {
    return Response.json({ error: "The profile could not be saved. Check that the Phase 3 Supabase migration has been applied." }, { status: 503 });
  }
}
