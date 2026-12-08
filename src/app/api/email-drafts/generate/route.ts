import { getDirectory } from "@/lib/directory";
import { scoreFounder } from "@/lib/matching";
import { loadDemoProfile } from "@/lib/profile-store";
import { generateEmailDraft } from "@/lib/email-generator";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let founderId: unknown;
  try { founderId = (await request.json() as { founder_id?: unknown }).founder_id; }
  catch { return Response.json({ error: "Choose a founder before generating a draft." }, { status: 400 }); }
  if (typeof founderId !== "string" || !founderId || founderId.length > 80) return Response.json({ error: "Choose a valid founder from the directory." }, { status: 400 });
  try {
    const [directory, saved] = await Promise.all([getDirectory(), loadDemoProfile()]);
    const founder = directory.founders.find(item => item.id === founderId);
    if (!founder) return Response.json({ error: "That founder is not in the current directory. Refresh the page and choose a listed founder." }, { status: 404 });
    if (!saved.configured || !saved.profile) return Response.json({ error: "Save a profile in My Profile and configure Supabase before generating a personalized email." }, { status: 409 });
    const match = scoreFounder(founder, saved.profile);
    const generated = generateEmailDraft(founder, saved.profile, match);
    return Response.json({ draft: generated, reasons: match.reasons.filter(reason => !reason.text.startsWith("No direct") && !reason.text.startsWith("Add ")), matchScore: match.score });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "The draft could not be generated. Review your profile and try again." }, { status: 422 });
  }
}
