import {NextRequest, NextResponse} from "next/server";
import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";

//Server-side invite token verification
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {token} = body;

    if (!token) {
      return NextResponse.json({ok: false, error: "Token is required"}, {status: 400});
    }

    const cookieStore = cookies();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({name, value, options}) => cookieStore.set(name, value, options));
          } catch {
            //Ignore errors
          }
        },
      },
    });

    //Try verifyOtp first
    const {data: verifyData, error: verifyError} = await supabase.auth.verifyOtp({
      token_hash: token,
      type: "invite",
    });

    if (verifyError) {
      //If verifyOtp fails, try direct API call
      const verifyResponse = await fetch(`${supabaseUrl}/auth/v1/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseAnonKey,
        },
        body: JSON.stringify({
          token: token,
          type: "invite",
        }),
      });

      if (!verifyResponse.ok) {
        const errorData = await verifyResponse.json().catch(() => ({}));
        return NextResponse.json(
          {ok: false, error: errorData.error?.message || "Invalid or expired token"},
          {status: 400}
        );
      }

      const apiData = await verifyResponse.json();

      if (apiData.access_token && apiData.refresh_token) {
        //Set session
        const {error: sessionError} = await supabase.auth.setSession({
          access_token: apiData.access_token,
          refresh_token: apiData.refresh_token,
        });

        if (sessionError) {
          return NextResponse.json({ok: false, error: sessionError.message}, {status: 400});
        }
      }
    }

    //Get the user to confirm session is set
    const {
      data: {user},
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ok: false, error: "Failed to verify user"}, {status: 400});
    }

    return NextResponse.json({ok: true, data: {user}});
  } catch (err) {
    console.error("Verify invite error:", err);
    return NextResponse.json({ok: false, error: "Internal server error"}, {status: 500});
  }
}

