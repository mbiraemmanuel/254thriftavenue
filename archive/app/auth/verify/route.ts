import {NextRequest, NextResponse} from "next/server";

//Intercept Supabase invite verification and redirect to password setup
//This route handles redirects from Supabase invite emails
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const token = requestUrl.searchParams.get("token");
  const type = requestUrl.searchParams.get("type");
  const code = requestUrl.searchParams.get("code");

  //If we have a code (from Supabase redirect after password setup), handle it
  if (code) {
    //Redirect to callback to exchange code for session
    return NextResponse.redirect(new URL(`/auth/callback?code=${encodeURIComponent(code)}`, requestUrl.origin));
  }

  //If this is an invite with a token, redirect to our password setup page
  if (type === "invite" && token) {
    return NextResponse.redirect(
      new URL(`/setup-password?token=${encodeURIComponent(token)}&type=invite`, requestUrl.origin)
    );
  }

  //Otherwise, redirect to login
  return NextResponse.redirect(new URL("/login", requestUrl.origin));
}

