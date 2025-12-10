import {NextRequest, NextResponse} from "next/server";
import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {email, password} = body;

    if (!email || !password) {
      return NextResponse.json({ok: false, error: "Email and password are required"}, {status: 400});
    }

    const requestUrl = new URL(request.url);
    const cookieStore = cookies();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    //Store cookies with their options as they're set
    const cookiesToReturn: Array<{name: string; value: string; options?: any}> = [];

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({name, value, options}) => {
              cookieStore.set(name, value, options);
              //Store for later inclusion in response
              cookiesToReturn.push({name, value, options});
            });
          } catch {
            //Ignore errors
          }
        },
      },
    });

    const {data, error} = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return NextResponse.json({ok: false, error: error.message}, {status: 400});
    }

    if (!data.session) {
      return NextResponse.json({ok: false, error: "Failed to create session"}, {status: 400});
    }

    //Use redirect to ensure cookies are properly set (like callback route)
    //This is the standard pattern for Supabase SSR
    const redirectUrl = new URL("/dashboard", requestUrl.origin);
    const redirectResponse = NextResponse.redirect(redirectUrl);
    
    //Ensure all cookies from cookieStore are included in the redirect response
    //Cookies were set during signInWithPassword via setAll callback
    cookieStore.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value);
    });
    
    //Also set the cookies we captured with their options
    cookiesToReturn.forEach(({name, value, options}) => {
      redirectResponse.cookies.set(name, value, options || {});
    });

    return redirectResponse;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ok: false, error: "Internal server error"}, {status: 500});
  }
}

