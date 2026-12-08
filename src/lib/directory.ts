import { startupSeed, founderSeed } from "@/lib/startup-seed";

export type DirectoryStartup = {
  id:string; name:string; website:string; industry:string; description:string;
  location:string; companyStage:string|null; careersUrl:string|null; sourceUrl:string;
};
export type DirectoryFounder = {
  id:string; startupId:string; name:string; role:string; company:string; industry:string;
  location:string; score:null; why:string; bio:string; experience:string|null;
  description:string; skills:string[]; website:string; linkedinUrl:string|null;
  sourceUrl:string; startupSourceUrl:string; careersUrl:string|null; companyStage:string|null;
};
export type DirectoryResult = {
  startups:DirectoryStartup[]; founders:DirectoryFounder[];
  mode:"connected"|"demo"|"fallback"; message:string;
};

function localPreview():Pick<DirectoryResult,"startups"|"founders"> {
  const startups:DirectoryStartup[]=startupSeed.map(({slug,...row})=>({...row,id:slug,companyStage:row.company_stage,careersUrl:row.careers_url,sourceUrl:row.source_url}));
  const startupBySlug=new Map(startupSeed.map(row=>[row.slug,row]));
  const founders:DirectoryFounder[]=founderSeed.map(row=>{
    const startup=startupBySlug.get(row.startup_slug)!;
    return {id:row.startup_slug,startupId:row.startup_slug,name:row.full_name,role:row.designation,
      company:startup.name,industry:startup.industry,location:startup.location,score:null,
      why:startup.description,bio:startup.description,experience:row.professional_background,
      description:startup.description,skills:[],website:startup.website,linkedinUrl:row.linkedin_url,
      sourceUrl:row.source_url,startupSourceUrl:startup.source_url,careersUrl:startup.careers_url,
      companyStage:startup.company_stage};
  });
  return {startups,founders};
}

export async function getDirectory():Promise<DirectoryResult>{
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key||url.includes("your-project-ref")||key.includes("replace_me")){
    return {...localPreview(),mode:"demo",message:"Supabase is not configured. Showing sourced local preview records; follow README setup to connect your database."};
  }

  const {connection}=await import("next/server");
  await connection();
  const {createClient}=await import("@supabase/supabase-js");
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const [startupResult,founderResult]=await Promise.all([
    client.from("startups").select("id,name,website,industry,description,location,company_stage,careers_url,source_url").order("name"),
    client.from("founders").select("id,startup_id,full_name,designation,professional_background,linkedin_url,email_status,source_url").order("full_name"),
  ]);
  if(startupResult.error||founderResult.error){
    return {...localPreview(),mode:"fallback",message:"Supabase is configured, but the directory could not be loaded. Showing sourced local preview records; check the migration and database policies."};
  }

  const startups:DirectoryStartup[]=(startupResult.data??[]).map(row=>({id:row.id,name:row.name,website:row.website,
    industry:row.industry,description:row.description,location:row.location,companyStage:row.company_stage,
    careersUrl:row.careers_url,sourceUrl:row.source_url}));
  const startupById=new Map(startups.map(row=>[row.id,row]));
  const founders:DirectoryFounder[]=(founderResult.data??[]).flatMap(row=>{
    const startup=startupById.get(row.startup_id);
    if(!startup)return [];
    return [{id:row.id,startupId:row.startup_id,name:row.full_name,role:row.designation,company:startup.name,
      industry:startup.industry,location:startup.location,score:null,why:startup.description,bio:startup.description,
      experience:row.professional_background,description:startup.description,skills:[],website:startup.website,
      linkedinUrl:row.linkedin_url,sourceUrl:row.source_url,startupSourceUrl:startup.sourceUrl,
      careersUrl:startup.careersUrl,companyStage:startup.companyStage}];
  });
  return {startups,founders,mode:"connected",message:"Connected to the Supabase startup directory."};
}
