import {getCurrentProfile} from "@/lib/auth";
import {redirect} from "next/navigation";
import {canManageSales} from "@/lib/rbac";
import DealForm from "@/components/DealForm";

export default async function NewDealPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  if (!canManageSales(profile.role)) {
    redirect("/dashboard");
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">New Deal</h1>
      <DealForm />
    </div>
  );
}

