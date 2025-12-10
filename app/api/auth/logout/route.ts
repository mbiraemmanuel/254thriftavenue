import {NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";

export async function POST() {
  try {
    const supabase = getSupabaseServerClient();
    const {error} = await supabase.auth.signOut();

    if (error) {
      return NextResponse.json({ok: false, error: error.message}, {status: 500});
    }

    return NextResponse.json({ok: true}, {status: 200});
  } catch (error) {
    return NextResponse.json(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

