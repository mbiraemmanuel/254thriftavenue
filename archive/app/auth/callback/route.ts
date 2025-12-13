import {NextRequest, NextResponse} from "next/server";
import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";
import {getCurrentProfile, bootstrapProfile} from "@/lib/auth";

//Handle Supabase auth callbacks (invites, email verification, etc.)
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next") || "/dashboard";

  if (code) {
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
            //Ignore errors in route handlers
          }
        },
      },
    });

    const {error} = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error("Auth callback error:", error);
      return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error.message)}`, requestUrl.origin));
    }

    //Get the user after code exchange
    const {
      data: {user},
    } = await supabase.auth.getUser();

    if (user) {
      //Ensure profile exists (trigger should create it, but double-check)
      let profile = await getCurrentProfile();
      if (!profile) {
        profile = await bootstrapProfile(user.id);
      }

      //Redirect to dashboard or specified next URL
      return NextResponse.redirect(new URL(next, requestUrl.origin));
    }
  }

  //If no code or user, redirect to login
  return NextResponse.redirect(new URL("/login", requestUrl.origin));
}

