import {NextRequest, NextResponse} from "next/server";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {isAdmin} from "@/lib/rbac";

//Invite a user with custom redirect URL to password setup page
export async function POST(request: NextRequest) {
  try {
    //Check authentication and admin role
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ok: false, error: "Unauthorized"}, {status: 401});
    }

    const profile = await getCurrentProfile();
    if (!profile || !isAdmin(profile.role)) {
      return NextResponse.json({ok: false, error: "Forbidden - Admin access required"}, {status: 403});
    }

    const body = await request.json();
    const {email} = body;

    if (!email || typeof email !== "string") {
      return NextResponse.json({ok: false, error: "Email is required"}, {status: 400});
    }

    //Get the app URL from environment
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const redirectTo = `${appUrl}/auth/verify`;

    //Invite the user with custom redirect URL
    const {data, error} = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo: redirectTo,
    });

    if (error) {
      console.error("Invite user error:", error);
      return NextResponse.json({ok: false, error: error.message}, {status: 400});
    }

    return NextResponse.json({
      ok: true,
      data: {
        user: data.user,
        message: "Invitation sent successfully",
      },
    });
  } catch (err) {
    console.error("Invite user error:", err);
    return NextResponse.json({ok: false, error: "Internal server error"}, {status: 500});
  }
}

