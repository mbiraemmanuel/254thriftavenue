import {getCurrentProfile} from "@/lib/auth";
import {redirect} from "next/navigation";
import DealDetail from "@/components/DealDetail";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{id: string}>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const {id} = await params;

  return <DealDetail dealId={id} />;
}

