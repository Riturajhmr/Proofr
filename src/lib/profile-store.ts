import { DEMO_PROFILE_ID, EMPTY_PROFILE, normalizeProfile, type ProfileDraft } from "@/lib/profile";

export function profileDatabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key && !url.includes("your-project-ref") && !key.includes("replace_me") ? { url, key } : null;
}

function headers(key: string) {
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
}

export async function loadDemoProfile(): Promise<{ configured: boolean; profile: ProfileDraft | null }> {
  const config = profileDatabaseConfig();
  if (!config) return { configured: false, profile: null };
  const [profileResponse, skillsResponse] = await Promise.all([
    fetch(`${config.url}/rest/v1/user_profiles?id=eq.${DEMO_PROFILE_ID}&select=*`, { headers: headers(config.key), cache: "no-store" }),
    fetch(`${config.url}/rest/v1/user_skills?profile_id=eq.${DEMO_PROFILE_ID}&select=skill_name&order=skill_name`, { headers: headers(config.key), cache: "no-store" }),
  ]);
  if (!profileResponse.ok || !skillsResponse.ok) throw new Error("Saved profile is unavailable.");
  const [profiles, skills] = await Promise.all([profileResponse.json(), skillsResponse.json()]) as [Record<string, unknown>[], { skill_name: string }[]];
  const row = profiles[0];
  if (!row) return { configured: true, profile: null };
  const profile = normalizeProfile({
    full_name: row.full_name, email: row.email, education: row.education_records ?? [],
    experience: row.experience_records ?? [], projects: row.projects ?? [],
    skills: skills.map(skill => skill.skill_name),
    professional_interests: typeof row.professional_interests === "string" ? row.professional_interests.split(/\s*,\s*/).filter(Boolean) : [],
  }, typeof row.resume_text === "string" ? row.resume_text : "", "manual");
  return { configured: true, profile };
}

export const blankDemoProfile = { ...EMPTY_PROFILE, id: DEMO_PROFILE_ID };
