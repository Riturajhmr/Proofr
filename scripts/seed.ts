import { loadEnvConfig } from "@next/env";
import { founderSeed, startupSeed } from "../src/lib/startup-seed";

loadEnvConfig(process.cwd());

async function main(){
  const url=process.env.SUPABASE_URL;
  const serviceRoleKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!serviceRoleKey||url.includes("your-project-ref")||serviceRoleKey.includes("replace_me")){
    throw new Error("Seeding needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local. The service-role key is for this script only; never expose it in browser code.");
  }
  const headers={apikey:serviceRoleKey,Authorization:`Bearer ${serviceRoleKey}`,"Content-Type":"application/json"};
  async function upsert<T>(table:string,rows:unknown[],conflict:string,returnRows:boolean){
    const response=await fetch(`${url}/rest/v1/${table}?on_conflict=${encodeURIComponent(conflict)}`,{
      method:"POST",headers:{...headers,Prefer:`resolution=merge-duplicates,return=${returnRows?"representation":"minimal"}`},body:JSON.stringify(rows)
    });
    if(!response.ok)throw new Error(`Could not seed ${table}: ${await response.text()}`);
    return returnRows?await response.json() as T[]:[];
  }
  const startupIds=new Map<string,string>();
  for(const {slug,...startup} of startupSeed){
    const [row]=await upsert<{id:string}>("startups",[startup],"website",true);
    if(!row?.id)throw new Error(`Could not retrieve the seeded ID for ${startup.name}.`);
    startupIds.set(slug,row.id);
  }
  const rows=founderSeed.map(({startup_slug,...founder})=>{
    const startupId=startupIds.get(startup_slug);
    if(!startupId)throw new Error(`No startup record found for founder ${founder.full_name}.`);
    return {startup_id:startupId,...founder};
  });
  await upsert("founders",rows,"startup_id,full_name",false);
  console.log(`Seed complete: ${startupSeed.length} startups and ${founderSeed.length} founder records processed. Re-running updates the same records.`);
}

main().catch(error=>{console.error(error instanceof Error?error.message:error);process.exitCode=1;});
