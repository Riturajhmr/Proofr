import assert from "node:assert/strict";
import { founderSeed, startupSeed } from "../src/lib/startup-seed";
import type { DirectoryFounder } from "../src/lib/directory";
import { EMPTY_PROFILE, type ProfileDraft } from "../src/lib/profile";
import { filterAndSortMatches, normalizeMatchText, rankFounders, scoreFounder } from "../src/lib/matching";

const startups = new Map(startupSeed.map(startup => [startup.slug, startup]));
const founders: DirectoryFounder[] = founderSeed.map(row => {
  const startup = startups.get(row.startup_slug)!;
  return {
    id: row.startup_slug, startupId: row.startup_slug, name: row.full_name, role: row.designation,
    company: startup.name, industry: startup.industry, location: startup.location,
    score: null, why: startup.description, bio: startup.description, experience: row.professional_background,
    description: startup.description, skills: [], website: startup.website, linkedinUrl: row.linkedin_url,
    sourceUrl: row.source_url, startupSourceUrl: startup.source_url, careersUrl: startup.careers_url,
    companyStage: startup.company_stage,
  };
});

function profile(overrides: Partial<ProfileDraft> = {}): ProfileDraft {
  return { ...EMPTY_PROFILE, ...overrides };
}

function main() {
  assert.equal(normalizeMatchText("  FINTECH—Payments! "), "fintech payments");
  const razorpay = founders.find(founder => founder.id === "razorpay")!;
  const exactSkills = scoreFounder(razorpay, profile({ skills: ["fintech", "Fintech", "SQL"] }));
  assert.equal(exactSkills.categories.find(category => category.key === "skills")?.score, 50);
  assert.ok(exactSkills.reasons.some(reason => reason.text.toLowerCase().includes("fintech")));

  const related = scoreFounder(razorpay, profile({ professional_interests: ["payments"] }));
  assert.ok((related.categories.find(category => category.key === "interests")?.score ?? 0) > 0);
  assert.ok(related.reasons.some(reason => reason.text.includes("payments")));
  const partialIndustry = scoreFounder(razorpay, profile({ professional_interests: ["financial services"] }));
  assert.ok((partialIndustry.categories.find(category => category.key === "interests")?.score ?? 0) > 0);

  const projectMatch = scoreFounder(razorpay, profile({ projects: [{ project_name: "Merchant billing", description: "A payments service", technologies: ["API"] }] }));
  assert.ok((projectMatch.categories.find(category => category.key === "projects")?.score ?? 0) > 0);

  const education = scoreFounder(razorpay, profile({ education: [{ institution: "IIT Roorkee", degree: "B.Tech", field_of_study: "Mechanical Engineering", graduation_year: "" }] }));
  assert.equal(education.categories.find(category => category.key === "education")?.score, 67);
  assert.ok(education.reasons.some(reason => reason.category === "education"));
  assert.ok(education.categories.find(category => category.key === "education")?.directoryEvidence[0]?.includes("IIT Roorkee"));

  const missing = scoreFounder(razorpay, EMPTY_PROFILE);
  assert.equal(missing.score, null);
  assert.equal(missing.confidence, "unavailable");
  assert.equal(missing.missingSections.length, 6);
  assert.ok(missing.reasons.every(reason => !reason.text.includes("overlaps on")));

  const skillsOnly = scoreFounder(razorpay, profile({ skills: ["fintech"] }));
  assert.equal(skillsOnly.score, 100);
  assert.equal(skillsOnly.confidence, "partial");
  assert.equal(skillsOnly.missingSections.length, 5);
  assert.ok(founders.every(founder => {
    const score = scoreFounder(founder, profile({ skills: ["fintech", "payments"], professional_interests: ["technology"] })).score;
    return score === null || (score >= 0 && score <= 100);
  }));

  const duplicateSkills = scoreFounder(razorpay, profile({ skills: ["FINTECH", "fintech"] }));
  assert.equal(duplicateSkills.categories.find(category => category.key === "skills")?.score, 100);
  const top = rankFounders(founders, profile({ skills: ["fintech"] }));
  assert.deepEqual(rankFounders(founders, profile({ skills: ["fintech"] })), top);
  assert.deepEqual(filterAndSortMatches(top, { industry: "Fintech", minimumScore: 100 }).map(row => row.founder.industry), Array(top.filter(row => row.founder.industry === "Fintech").length).fill("Fintech"));
  assert.ok(filterAndSortMatches(top, { location: "Mumbai, India" }).every(row => row.founder.location === "Mumbai, India"));
  assert.deepEqual(filterAndSortMatches(top, { sort: "founder" }).map(row => row.founder.name), [...founders.map(row => row.name)].sort((a, b) => a.localeCompare(b)));
  assert.deepEqual(filterAndSortMatches(top, { sort: "startup" }).map(row => row.founder.company), [...founders.map(row => row.company)].sort((a, b) => a.localeCompare(b)));

  console.log("Matching checks passed: normalization, exact and partial overlap, education evidence, missing profile fields, duplicate skills, bounded scores, deterministic ranking, filters, sorting, and factual reasons.");
}

main();
