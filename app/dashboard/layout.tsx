import {redirect} from "next/navigation";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import NavBar from "@/components/NavBar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    console.error("Dashboard layout: No user found, redirecting to login");
    redirect("/login");
  }

  let profile = await getCurrentProfile();
  if (!profile) {
    //Profile doesn't exist, bootstrap it
    const {bootstrapProfile} = await import("@/lib/auth");
    profile = await bootstrapProfile(user.id);
    if (!profile) {
      //If bootstrap fails, redirect to login
      redirect("/login");
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar profile={profile} />
      {profile.test_mode_enabled && (
        <div className="bg-red-600 text-white text-center py-2 px-4">
          <span className="font-bold">TEST MODE ENABLED</span> - You are viewing and creating test data only
        </div>
      )}
      <main className="container mx-auto px-4 py-8">{children}</main>
    </div>
  );
}

