import type { DirectoryFounder } from "@/lib/directory";
import type { ProfileDraft } from "@/lib/profile";
import type { FounderMatch, MatchCategoryKey } from "@/lib/matching";
import { normalizeMatchText } from "@/lib/matching";

export type GeneratedEmailDraft = { subject: string; body: string; wordCount: number; personalization: string[] };

function words(text: string) { return text.trim().split(/\s+/).filter(Boolean).length; }

function trimWords(text: string, max: number): string {
  const parts = text.trim().split(/\s+/);
  return parts.length <= max ? text.trim() : `${parts.slice(0, max).join(" ").replace(/[,.!?;:]$/, "")}…`;
}

function categoryClaim(key: MatchCategoryKey, evidence: string[], profile: ProfileDraft): string {
  if (key === "skills") return `My profile lists ${evidence.slice(0, 2).join(" and ")}.`;
  if (key === "experience") {
    const terms = evidence.map(normalizeMatchText);
    const record = profile.experience.find(item => terms.some(term => normalizeMatchText(`${item.company_name} ${item.job_title} ${item.description}`).includes(term))) ?? profile.experience[0];
    if (!record) return "";
    return `My profile records ${[record.job_title, record.company_name && `at ${record.company_name}`, record.duration && `(${record.duration})`].filter(Boolean).join(" ")}${record.description ? `: ${trimWords(record.description, 18)}` : "."}`;
  }
  if (key === "education") {
    const record = profile.education.find(item => evidence.some(term => normalizeMatchText(`${item.institution} ${item.degree} ${item.field_of_study}`).includes(normalizeMatchText(term)))) ?? profile.education[0];
    if (!record) return "";
    return `My education includes ${[record.degree, record.field_of_study, record.institution && `at ${record.institution}`].filter(Boolean).join(" · ")}.`;
  }
  if (key === "projects") {
    const terms = evidence.map(normalizeMatchText);
    const record = profile.projects.find(item => terms.some(term => normalizeMatchText(`${item.project_name} ${item.description} ${item.technologies.join(" ")}`).includes(term))) ?? profile.projects[0];
    if (!record) return "";
    return `A project in my profile is ${record.project_name}${record.description ? `: ${trimWords(record.description, 16)}` : ""}${record.technologies.length ? ` Technologies listed: ${record.technologies.slice(0, 3).join(", ")}` : ""}.`;
  }
  const interests = profile.professional_interests.filter(item => evidence.some(term => normalizeMatchText(item).includes(normalizeMatchText(term))));
  const selected = interests.length ? interests : profile.professional_interests;
  return selected.length ? `My stated professional interests include ${selected.slice(0, 2).join(" and ")}.` : "";
}

export function generateEmailDraft(founder: DirectoryFounder, profile: ProfileDraft, match: FounderMatch): GeneratedEmailDraft {
  const categories = match.categories.filter(category => category.available && category.score !== null && category.score > 0 && category.profileEvidence.length > 0)
    .sort((a, b) => (b.points ?? 0) - (a.points ?? 0));
  const usableCategories = categories.filter(category => ["skills", "experience", "projects"].includes(category.key));
  if (!profile.full_name.trim() || !usableCategories.length) {
    throw new Error("Complete your name and add a relevant skill, work experience, or project that matches this founder before generating a draft.");
  }
  const chosen = [...usableCategories.slice(0, 2)];
  if (chosen.length < 2) {
    const other = categories.find(category => !chosen.some(item => item.key === category.key));
    if (other) chosen.push(other);
  }
  const claims = chosen.map(category => categoryClaim(category.key, category.profileEvidence, profile)).filter(Boolean);
  if (!claims.length) throw new Error("Add a specific skill, experience, project, education record, or professional interest to My Profile before generating a draft.");
  const matchedTerms = [...new Set(chosen.flatMap(category => category.profileEvidence.slice(0, 2)))].slice(0, 3);
  const firstName = founder.name.trim().split(/\s+/)[0];
  const companyContext = founder.description.trim()
    ? `The company directory describes its work this way: ${trimWords(founder.description, 19)}`
    : `The directory lists ${founder.company} in the ${founder.industry} category, so I have kept my reason for contacting you grounded in that available information.`;
  const bodyParts = [
    `Hi ${firstName},`,
    `I’m reaching out because ${founder.company} works in ${founder.industry}, and your role as ${founder.role} made this a relevant person to contact.`,
    `${companyContext} My profile and the available ${founder.company} information overlap on ${matchedTerms.join(", ")}; that is the specific reason for my note.`,
    ...claims,
    `I’m exploring early-career opportunities where my background may be useful. If there is a relevant opportunity, would you be open to a brief conversation or point me toward the right application path? I understand if your schedule is full.`,
    `Thank you for your time.`,
    `Best,`,
    profile.full_name.trim(),
  ];
  const body = bodyParts.join("\n\n");
  const wordCount = words(body);
  if (wordCount < 100 || wordCount > 150) throw new Error("The available profile information did not produce a concise 100–150 word draft. Add another relevant profile detail and try again.");
  return { subject: `Early-career opportunities at ${founder.company}`, body, wordCount, personalization: matchedTerms };
}
