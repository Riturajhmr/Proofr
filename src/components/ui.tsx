import Link from "next/link";
import { ArrowUpRight, Building2, MapPin } from "lucide-react";
import type { DirectoryFounder } from "@/lib/directory";
import type { FounderMatch } from "@/lib/matching";

export function Button({children,href,className="",onClick,type="button"}:{children:React.ReactNode;href?:string;className?:string;onClick?:()=>void;type?:"button"|"submit"}){
  const c=`btn ${className}`;
  return href?<Link href={href} className={c}>{children}</Link>:<button type={type} className={c} onClick={onClick}>{children}</button>;
}
export function Badge({status}:{status:string}){return <span className={`status status-${status.toLowerCase().replaceAll(" ","-")}`}>{status}</span>}
export function DatabaseNotice({mode,message}:{mode:"connected"|"demo"|"fallback";message:string}){
  const icon=mode==="connected"?"●":"!";
  return <div className="mock-note" role="status" data-database-mode={mode} style={mode==="connected"?{borderColor:"#cde5dc",color:"#26745e"}:{}}>{icon} {message}</div>;
}
export function FounderCard({founder,match}:{founder:DirectoryFounder;match?:FounderMatch}){
  const scoreColor = match?.score === null || match?.score === undefined ? "#87929b" : match.score >= 70 ? "var(--green)" : match.score >= 40 ? "#a36b16" : "#ae463d";
  return <article className="card founder-card"><div className="founder-card-top"><div className="founder-initial">{founder.name.split(" ").map(s=>s[0]).join("")}</div><div><h3>{founder.name}</h3><div className="role">{founder.role}</div></div><div style={{marginLeft:"auto",textAlign:"right",minWidth:65}}><strong style={{fontSize:18,color:scoreColor}}>{match?.score===null||match?.score===undefined?"—":`${match.score}%`}</strong><small style={{display:"block",fontSize:9,color:"#87929b"}}>{match?.confidence==="partial"?"provisional match":"match"}</small></div></div><div className="company-label"><Building2 size={13} style={{display:"inline",verticalAlign:"-2px",marginRight:4}}/>{founder.company} <span style={{color:"#a5adb4"}}>·</span> {founder.industry} <span style={{color:"#a5adb4"}}>·</span> <MapPin size={12} style={{display:"inline",verticalAlign:"-2px"}}/> {founder.location}</div><p>{founder.description}</p>{match&&<div style={{margin:"12px 0",fontSize:11,color:"#586873"}}><strong style={{display:"block",marginBottom:5,color:"#344752"}}>Why this match</strong><ul style={{paddingLeft:17,margin:0,display:"grid",gap:4}}>{match.reasons.slice(0,3).map((reason,index)=><li key={`${reason.category}-${index}`}>{reason.text}</li>)}</ul></div>}<div className="tags"><span className="tag">Public source linked</span></div><div className="card-foot"><span className="tag">{founder.companyStage??"Startup"}</span><Link className="text-link" href={`/founders/${founder.id}`}>View profile <ArrowUpRight size={13} style={{display:"inline",verticalAlign:"-2px"}}/></Link></div></article>;
}
export function PageHeading({eyebrow,title,description,action}:{eyebrow:string;title:string;description:string;action?:React.ReactNode}){return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>}
