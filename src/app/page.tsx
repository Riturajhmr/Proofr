import { DashboardClient } from "@/components/dashboard-client";
import { getDirectory } from "@/lib/directory";
import { rankFounders } from "@/lib/matching";
import { loadDemoProfile } from "@/lib/profile-store";

export default async function Home() {
  const directory = await getDirectory();
  let profile = null;
  try { profile = (await loadDemoProfile()).profile; } catch { /* The dashboard labels profile-dependent metrics as unavailable. */ }
  const scores = profile ? rankFounders(directory.founders, profile).map(item => item.match.score) : [];
  const matchingCount = profile ? scores.filter(score => score !== null && score > 0).length : null;
  return <DashboardClient founderCount={directory.founders.length} matchingCount={matchingCount} profileAvailable={Boolean(profile)} mode={directory.mode} message={directory.message}/>;
}
