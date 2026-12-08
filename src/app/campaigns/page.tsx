import {getDirectory} from "@/lib/directory";
import {CampaignsClient} from "@/components/campaigns-client";
import {rankFounders} from "@/lib/matching";
import {EMPTY_PROFILE} from "@/lib/profile";
import {loadDemoProfile} from "@/lib/profile-store";

export default async function Campaigns({searchParams}:{searchParams:Promise<{founder?:string}>}){
  const [query,directory]=await Promise.all([searchParams,getDirectory()]);
  let profile = null;
  try { profile = (await loadDemoProfile()).profile; } catch { /* The client presents the unavailable-profile state. */ }
  const founders = rankFounders(directory.founders, profile ?? EMPTY_PROFILE);
  return <CampaignsClient founders={founders} initialFounderId={query.founder??null} mode={directory.mode} message={directory.message} profileAvailable={Boolean(profile)}/>;
}
