import type { DirectoryFounder } from "@/lib/directory";
import type { ProfileDraft } from "@/lib/profile";

export const MATCH_WEIGHTS = {
  skills: 40,
  experience: 25,
  education: 10,
  projects: 15,
  interests: 10,
} as const;

export type MatchCategoryKey = keyof typeof MATCH_WEIGHTS;
export type MatchCategory = {
  key: MatchCategoryKey;
  label: string;
  weight: number;
  available: boolean;
  score: number | null;
  points: number | null;
  profileEvidence: string[];
  directoryEvidence: string[];
  note?: string;
};
export type MatchReason = { category: MatchCategoryKey | "profile"; text: string };
export type FounderMatch = {
  score: number | null;
  confidence: "full" | "partial" | "unavailable";
  scoredWeight: number;
  categories: MatchCategory[];
  reasons: MatchReason[];
  missingSections: string[];
};
export type ScoredFounder = { founder: DirectoryFounder; match: FounderMatch };

const labels: Record<MatchCategoryKey, string> = {
  skills: "Skills overlap",
  experience: "Experience relevance",
  education: "Education relevance",
  projects: "Project relevance",
  interests: "Professional interests",
};
const sectionNames: Record<MatchCategoryKey, string> = {
  skills: "technical skills",
  experience: "work experience",
  education: "education",
  projects: "projects",
  interests: "professional interests",
};
const stopWords = new Set("a an and are as at be by for from has have in into is it of on or our the their this to was were with your you".split(" "));

export function normalizeMatchText(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, " ").replace(/\s+/g, " ").trim();
}

function tokens(values: string[]): string[] {
  return [...new Set(values.flatMap(value => normalizeMatchText(value).split(" ")))]
    .filter(token => token.length > 1 && !stopWords.has(token));
}

function includesPhrase(target: string[], phrase: string): boolean {
  const normalized = normalizeMatchText(phrase);
  if (!normalized) return false;
  return target.some(value => ` ${normalizeMatchText(value)} `.includes(` ${normalized} `));
}

function directSkillMatches(skills: string[], target: string[]) {
  const unique = new Map<string, string>();
  for (const skill of skills) {
    const normalized = normalizeMatchText(skill);
    if (normalized && !unique.has(normalized)) unique.set(normalized, skill.trim());
  }
  const uniqueSkills = [...unique.values()];
  const matches = uniqueSkills.filter(skill => includesPhrase(target, skill));
  return { score: uniqueSkills.length ? matches.length / uniqueSkills.length * 100 : null, matches };
}

function overlap(values: string[], target: string[]) {
  const profileTokens = tokens(values);
  const targetTokens = new Set(tokens(target));
  const matchedTokens = profileTokens.filter(token => targetTokens.has(token));
  const matchedSet = new Set(matchedTokens);
  const evidence = new Set<string>();
  for (const value of values) {
    const words = normalizeMatchText(value).split(" ").filter(word => word.length > 1 && !stopWords.has(word));
    for (let size = Math.min(3, words.length); size >= 1; size--) {
      for (let index = 0; index <= words.length - size; index++) {
        const phrase = words.slice(index, index + size).join(" ");
        const phraseTokens = phrase.split(" ");
        if (phraseTokens.every(token => matchedSet.has(token)) && includesPhrase(target, phrase)) evidence.add(phrase);
      }
      if (evidence.size >= 3) break;
    }
    if (evidence.size >= 3) break;
  }
  return { score: profileTokens.length ? matchedTokens.length / profileTokens.length * 100 : null, evidence: [...evidence].slice(0, 3) };
}

function founderCorpus(founder: DirectoryFounder): string[] {
  return [founder.role, founder.company, founder.industry, founder.description,
    founder.experience ?? "", founder.companyStage ?? ""].filter(Boolean);
}

function profileValues(profile: ProfileDraft, key: MatchCategoryKey): string[] {
  switch (key) {
    case "skills": return [...new Set(profile.skills.map(skill => skill.trim()).filter(Boolean))];
    case "experience": return profile.experience.flatMap(row => [row.company_name, row.job_title, row.duration, row.description]).filter(Boolean);
    case "education": return profile.education.flatMap(row => [row.institution, row.degree, row.field_of_study]).filter(Boolean);
    case "projects": return profile.projects.flatMap(row => [row.project_name, row.description, ...row.technologies]).filter(Boolean);
    case "interests": return profile.professional_interests.filter(Boolean);
  }
}

function evaluateCategory(key: MatchCategoryKey, profile: ProfileDraft, founder: DirectoryFounder): MatchCategory {
  const values = profileValues(profile, key);
  const target = key === "education"
    ? [founder.experience ?? ""].filter(Boolean)
    : key === "skills"
      ? [founder.industry, founder.description, founder.role, founder.experience ?? ""].filter(Boolean)
      : founderCorpus(founder);
  const profileEvidence: string[] = [];
  const directoryEvidence: string[] = [];
  let score: number | null = null;
  let note: string | undefined;

  if (!values.length) {
    note = `Add ${sectionNames[key]} in My Profile; this category is not scored yet.`;
  } else if (!target.length) {
    note = key === "education" ? "The founder's sourced background does not include education details, so this category is not scored." : "Comparable founder or company details are unavailable, so this category is not scored.";
  } else if (key === "skills") {
    const result = directSkillMatches(values, target);
    score = result.score;
    profileEvidence.push(...result.matches);
    directoryEvidence.push(...result.matches.map(skill => target.find(value => includesPhrase([value], skill)) ?? `${founder.company} directory information`));
  } else if (key === "education") {
    const matched = values.filter(value => includesPhrase(target, value));
    score = matched.length / values.length * 100;
    profileEvidence.push(...matched);
    directoryEvidence.push(...matched.map(() => founder.experience!));
  } else {
    const result = overlap(values, target);
    score = result.score;
    profileEvidence.push(...result.evidence);
    directoryEvidence.push(...result.evidence.map(term => target.find(value => includesPhrase([value], term)) ?? `${founder.company} directory information`));
  }

  const weight = MATCH_WEIGHTS[key];
  return { key, label: labels[key], weight, available: score !== null, score: score === null ? null : Math.round(score), points: score === null ? null : score * weight / 100, profileEvidence, directoryEvidence, ...(note ? { note } : {}) };
}

export function getMissingMatchSections(profile: ProfileDraft): string[] {
  const missing = (Object.keys(MATCH_WEIGHTS) as MatchCategoryKey[])
    .filter(key => !profileValues(profile, key).some(value => normalizeMatchText(value)))
    .map(key => sectionNames[key]);
  if (!profile.full_name.trim() || !profile.email.trim()) missing.unshift("personal information");
  return missing;
}

export function hasMatchInputs(profile: ProfileDraft): boolean {
  return (Object.keys(MATCH_WEIGHTS) as MatchCategoryKey[])
    .some(key => profileValues(profile, key).some(value => normalizeMatchText(value)));
}

export function scoreFounder(founder: DirectoryFounder, profile: ProfileDraft): FounderMatch {
  const categories = (Object.keys(MATCH_WEIGHTS) as MatchCategoryKey[]).map(key => evaluateCategory(key, profile, founder));
  const available = categories.filter(category => category.available);
  const scoredWeight = available.reduce((sum, category) => sum + category.weight, 0);
  const weightedScore = available.reduce((sum, category) => sum + (category.points ?? 0), 0);
  const score = scoredWeight ? Math.max(0, Math.min(100, Math.round(weightedScore / scoredWeight * 100))) : null;
  const missingSections = getMissingMatchSections(profile);
  const confidence = score === null ? "unavailable" : missingSections.length ? "partial" : "full";

  const reasons: MatchReason[] = [];
  for (const category of categories.filter(item => item.available && item.score! > 0)) {
    const terms = category.profileEvidence.slice(0, 2).map(term => `“${term}”`).join(" and ");
    const text = category.key === "education"
      ? `Your education and ${founder.name}'s sourced background both reference ${terms}.`
      : `Profile and ${founder.company} directory evidence both include ${terms}.`;
    reasons.push({ category: category.key, text });
  }
  for (const category of categories.filter(item => item.available && item.score === 0)) {
    reasons.push({ category: category.key, text: `No direct ${category.label.toLowerCase()} overlap was found in the available profile and ${founder.company} information.` });
  }
  for (const category of categories.filter(item => !item.available)) {
    reasons.push({ category: category.key, text: category.note ?? `${labels[category.key]} was not scored.` });
  }
  return { score, confidence, scoredWeight, categories, reasons: reasons.slice(0, 3), missingSections };
}

export function rankFounders(founders: DirectoryFounder[], profile: ProfileDraft): ScoredFounder[] {
  return founders.map(founder => ({ founder, match: scoreFounder(founder, profile) })).sort((left, right) => {
    if (left.match.score === null && right.match.score !== null) return 1;
    if (right.match.score === null && left.match.score !== null) return -1;
    return (right.match.score ?? -1) - (left.match.score ?? -1) ||
      compareText(left.founder.company, right.founder.company) || compareText(left.founder.name, right.founder.name) || compareText(left.founder.id, right.founder.id);
  });
}

export type MatchFilters = { query?: string; industry?: string; location?: string; minimumScore?: number; sort?: "best" | "startup" | "founder" };

function compareText(left: string, right: string): number {
  const a = normalizeMatchText(left);
  const b = normalizeMatchText(right);
  return a < b ? -1 : a > b ? 1 : 0;
}

export function filterAndSortMatches(matches: ScoredFounder[], filters: MatchFilters): ScoredFounder[] {
  const query = normalizeMatchText(filters.query ?? "");
  const result = matches.filter(({ founder, match }) => {
    const searchText = normalizeMatchText([founder.name, founder.company, founder.industry, founder.location, founder.description, founder.experience ?? ""].join(" "));
    return (!query || searchText.includes(query)) && (!filters.industry || founder.industry === filters.industry) &&
      (!filters.location || founder.location === filters.location) &&
      (filters.minimumScore === undefined || (match.score !== null && match.score >= filters.minimumScore));
  });
  if (filters.sort === "startup") return result.sort((a, b) => compareText(a.founder.company, b.founder.company) || compareText(a.founder.name, b.founder.name) || compareText(a.founder.id, b.founder.id));
  if (filters.sort === "founder") return result.sort((a, b) => compareText(a.founder.name, b.founder.name) || compareText(a.founder.company, b.founder.company) || compareText(a.founder.id, b.founder.id));
  return result.sort((a, b) => {
    if (a.match.score === null && b.match.score !== null) return 1;
    if (b.match.score === null && a.match.score !== null) return -1;
    return (b.match.score ?? -1) - (a.match.score ?? -1) || compareText(a.founder.company, b.founder.company) || compareText(a.founder.name, b.founder.name) || compareText(a.founder.id, b.founder.id);
  });
}
