export const OUTREACH_STATUSES = ["draft", "ready_to_test", "test_sent", "replied", "archived"] as const;
export type OutreachStatus = typeof OUTREACH_STATUSES[number];
export type OutreachRecord = {
  id: string;
  email_draft_id: string;
  founder_id: string;
  status: OutreachStatus;
  created_at: string;
  updated_at: string;
  founder: { full_name: string; startup: { name: string } | null } | null;
  draft: { subject: string } | null;
};

export const LOCAL_DRAFTS_KEY = "reachforge:email-drafts:v1";
export const LOCAL_OUTREACH_KEY = "reachforge:outreach-status:v1";

export function isManualOutreachStatus(value: unknown): value is "replied" | "archived" {
  return value === "replied" || value === "archived";
}

export function displayOutreachStatus(value: OutreachStatus): string {
  return ({ draft: "Draft", ready_to_test: "Ready to test", test_sent: "Test sent", replied: "Replied", archived: "Archived" })[value];
}

export function outreachFromDraft(draft: { id: string; founder_id: string; subject: string; created_at?: string; updated_at?: string; status?: string }, previousStatus?: OutreachStatus, founder?: OutreachRecord["founder"]): OutreachRecord {
  const now = new Date().toISOString();
  const status = previousStatus ?? (draft.status === "draft" ? "draft" : "ready_to_test");
  return {
    id: draft.id,
    email_draft_id: draft.id,
    founder_id: draft.founder_id,
    status,
    created_at: draft.created_at ?? now,
    updated_at: draft.updated_at ?? now,
    founder: founder ?? null,
    draft: { subject: draft.subject },
  };
}

export function mergeUniqueOutreachRecords(records: OutreachRecord[], record: OutreachRecord): OutreachRecord[] {
  return [record, ...records.filter(item => item.email_draft_id !== record.email_draft_id)];
}

export function calculateDashboardMetrics(input: {
  founderCount: number;
  profileAvailable: boolean;
  matchScores: (number | null)[];
  draftsCount: number | null;
  outreach: OutreachRecord[] | null;
}) {
  return {
    founderCount: input.founderCount,
    matchingFounderCount: input.profileAvailable ? input.matchScores.filter(score => score !== null && score > 0).length : null,
    draftsCount: input.draftsCount,
    testSentCount: input.outreach ? input.outreach.filter(record => record.status === "test_sent").length : null,
  };
}

export async function sendTestAndTrack(
  draftId: string,
  deliver: () => Promise<unknown>,
  updateStatus: (id: string, status: OutreachStatus) => Promise<boolean>,
): Promise<{ tracked: boolean }> {
  await deliver();
  try { return { tracked: await updateStatus(draftId, "test_sent") }; }
  catch { return { tracked: false }; }
}

export async function updateOutreachStatus(
  db: { url: string; key: string },
  draftId: string,
  status: OutreachStatus,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  const response = await fetcher(`${db.url}/rest/v1/outreach?email_draft_id=eq.${draftId}`, {
    method: "PATCH",
    headers: { apikey: db.key, Authorization: `Bearer ${db.key}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
    cache: "no-store",
  });
  if (!response.ok) return false;
  const rows = await response.json() as unknown[];
  return rows.length === 1;
}

