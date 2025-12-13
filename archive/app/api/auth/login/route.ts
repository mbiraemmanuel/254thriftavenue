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

    //Track cookies that are set via setAll callback
    const cookiesSet: Array<{name: string; value: string; options?: any}> = [];

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: Array<{name: string; value: string; options?: any}>) {
          console.log("setAll callback triggered with", cookiesToSet.length, "cookies");
          try {
            cookiesToSet.forEach(({name, value, options}) => {
              cookieStore.set(name, value, options);
              cookiesSet.push({name, value, options});
            });
          } catch (err) {
            console.error("Error in setAll callback:", err);
          }
        },
      },
    } as any);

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

    //Create redirect response first
    const redirectUrl = new URL("/dashboard", requestUrl.origin);
    const redirectResponse = NextResponse.redirect(redirectUrl);

    //Try to set session - this may trigger setAll callback
    //But don't fail if it doesn't - we'll set cookies manually if needed
    const {error: setSessionError} = await supabase.auth.setSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    });

    if (setSessionError) {
      console.error("Login: Error setting session:", setSessionError);
      //Don't fail here - we'll set cookies manually
    }

    console.log("Login: Successfully authenticated user", data.user?.id);
    console.log("Login: Cookies set via callback:", cookiesSet.length);
    console.log("Login: Cookie names from callback:", cookiesSet.map(c => c.name));
    
    //Get all cookies from cookieStore
    const allCookies = cookieStore.getAll();
    console.log("Login: All cookies in store:", allCookies.map(c => c.name));
    
    //Copy all cookies to redirect response
    //Priority: cookies from setAll callback (with their options), then cookieStore
    cookiesSet.forEach(({name, value, options}) => {
      if (options) {
        redirectResponse.cookies.set(name, value, options);
      } else {
        redirectResponse.cookies.set(name, value, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
        });
      }
    });
    
    //If no cookies were set via callback, manually construct the auth cookie from session
    if (cookiesSet.length === 0) {
      //Extract project ref from Supabase URL to construct cookie name
      const projectRef = supabaseUrl.split("//")[1].split(".")[0];
      const cookieName = `sb-${projectRef}-auth-token`;
      
      //Create session object that Supabase expects
      const sessionPayload = JSON.stringify({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in,
        token_type: data.session.token_type,
        user: data.user,
      });
      
      //Set the auth cookie directly
      redirectResponse.cookies.set(cookieName, sessionPayload, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7, // 7 days
      });
      
      console.log("Login: Manually set auth cookie:", cookieName);
    } else {
      //Copy cookies from cookieStore as backup
      allCookies.forEach((cookie) => {
        if (!cookiesSet.find(c => c.name === cookie.name)) {
          redirectResponse.cookies.set(cookie.name, cookie.value, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 7,
          });
        }
      });
    }
    
    console.log("Login: Final cookies in redirect response:", redirectResponse.cookies.getAll().map(c => c.name));
    
    return redirectResponse;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ok: false, error: "Internal server error"}, {status: 500});
  }
}

