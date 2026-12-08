import { OutreachClient } from "@/components/outreach-client";
import { getDirectory } from "@/lib/directory";

export default async function Outreach() {
  const directory = await getDirectory();
  return <OutreachClient founders={directory.founders} mode={directory.mode} message={directory.message}/>;
}
