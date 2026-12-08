import { connection } from "next/server";
import { getDirectory } from "@/lib/directory";
import { PageHeading, DatabaseNotice } from "@/components/ui";
import { DiscoverDirectory } from "@/components/discover-directory";
import { hasMatchInputs, rankFounders } from "@/lib/matching";
import { EMPTY_PROFILE } from "@/lib/profile";
import { loadDemoProfile } from "@/lib/profile-store";

export default async function Discover(){
  await connection();
  const directory = await getDirectory();
  let profileConfigured = false;
  let profileError = false;
  let profile: Awaited<ReturnType<typeof loadDemoProfile>>["profile"] = null;
  try {
    const saved = await loadDemoProfile();
    profileConfigured = saved.configured;
    profile = saved.profile;
  } catch {
    profileError = true;
  }
  const activeProfile = profile ?? EMPTY_PROFILE;
  const profileAvailable = Boolean(profile && hasMatchInputs(profile));
  const matches = rankFounders(directory.founders, activeProfile);
  return <><PageHeading eyebrow="Your next connection" title="Discover founders" description="Explore sourced founders ranked against your saved profile."/><DatabaseNotice mode={directory.mode} message={directory.message}/><DiscoverDirectory founders={matches} profileConfigured={profileConfigured} profileAvailable={profileAvailable} profileError={profileError}/></>;
}
