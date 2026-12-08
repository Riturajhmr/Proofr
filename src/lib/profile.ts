export type EducationRecord = { institution: string; degree: string; field_of_study: string; graduation_year: string };
export type ExperienceRecord = { company_name: string; job_title: string; duration: string; description: string };
export type ProjectRecord = { project_name: string; description: string; technologies: string[] };
export type ProfileDraft = {
  full_name: string;
  email: string;
  education: EducationRecord[];
  experience: ExperienceRecord[];
  skills: string[];
  projects: ProjectRecord[];
  professional_interests: string[];
  resume_text: string;
  extraction_source: "ollama" | "fallback" | "manual";
};

export const DEMO_PROFILE_ID = "00000000-0000-4000-8000-000000000001";

export const EMPTY_PROFILE: ProfileDraft = {
  full_name: "", email: "", education: [], experience: [], skills: [], projects: [],
  professional_interests: [], resume_text: "", extraction_source: "manual",
};

const skillVocabulary = ["JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "SQL", "HTML", "CSS", "React", "Next.js", "Node.js", "Express", "Django", "Flask", "FastAPI", "PostgreSQL", "MySQL", "MongoDB", "Redis", "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Git", "Figma", "Excel", "Power BI", "Tableau", "Pandas", "NumPy", "TensorFlow", "PyTorch", "scikit-learn", "Machine Learning", "Data Analysis", "REST APIs", "GraphQL"];

export function extractFallbackProfile(text: string): ProfileDraft {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const email = text.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] ?? "";
  const name = lines.find(line => /^[A-Za-z][A-Za-z .'-]{1,59}$/.test(line) && !/^(resume|curriculum vitae|profile|contact|education|experience|skills)$/i.test(line)) ?? "";
  const normalized = text.toLowerCase();
  const skills = skillVocabulary.filter(skill => {
    const escaped = skill.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, "i").test(normalized);
  });
  return { ...EMPTY_PROFILE, full_name: name, email, skills, resume_text: text, extraction_source: "fallback" };
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").map(item => item.trim()).filter(Boolean) : [];
}

export function normalizeProfile(value: unknown, resumeText: string, source: "ollama" | "fallback" | "manual"): ProfileDraft {
  const record = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const education = Array.isArray(record.education) ? record.education.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    return [{ institution: String(row.institution ?? ""), degree: String(row.degree ?? ""), field_of_study: String(row.field_of_study ?? ""), graduation_year: String(row.graduation_year ?? "") }];
  }) : [];
  const experience = Array.isArray(record.experience) ? record.experience.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    return [{ company_name: String(row.company_name ?? ""), job_title: String(row.job_title ?? ""), duration: String(row.duration ?? ""), description: String(row.description ?? "") }];
  }) : [];
  const projects = Array.isArray(record.projects) ? record.projects.flatMap(item => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    return [{ project_name: String(row.project_name ?? ""), description: String(row.description ?? ""), technologies: strings(row.technologies) }];
  }) : [];
  return {
    ...EMPTY_PROFILE,
    full_name: typeof record.full_name === "string" ? record.full_name.trim() : "",
    email: typeof record.email === "string" ? record.email.trim() : "",
    education, experience, skills: [...new Set(strings(record.skills))], projects,
    professional_interests: strings(record.professional_interests), resume_text: resumeText,
    extraction_source: source,
  };
}
