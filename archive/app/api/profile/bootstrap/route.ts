import {NextResponse} from "next/server";
import {getCurrentUser, bootstrapProfile} from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ok: false, error: "Unauthorized"}, {status: 401});
    }

    const profile = await bootstrapProfile(user.id);
    if (!profile) {
      return NextResponse.json(
        {ok: false, error: "Failed to bootstrap profile"},
        {status: 500}
      );
    }

    return NextResponse.json({ok: true, data: profile}, {status: 200});
  } catch (error) {
    return NextResponse.json(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

