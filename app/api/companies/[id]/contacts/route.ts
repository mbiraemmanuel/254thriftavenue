import {NextRequest, NextResponse} from "next/server";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {addTestModeFilter} from "@/lib/rbac";

export type ApiSuccess<T> = {ok: true; data: T};
export type ApiError = {ok: false; error: string; code?: string};

//GET /api/companies/[id]/contacts - List contacts for a company
export async function GET(
  request: NextRequest,
  {params}: {params: Promise<{id: string}>}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ok: false, error: "Unauthorized"} as ApiError, {status: 401});
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json({ok: false, error: "Profile not found"} as ApiError, {status: 404});
    }

    const {id: companyId} = await params;
    const supabase = getSupabaseServerClient();

    let query = supabase
      .from("contacts")
      .select("*")
      .eq("company_id", companyId);
    query = addTestModeFilter(query, profile.test_mode_enabled);

    const {data, error} = await query.order("is_primary", {ascending: false}).order("full_name", {ascending: true});

    if (error) {
      return NextResponse.json({ok: false, error: error.message} as ApiError, {status: 500});
    }

    return NextResponse.json({ok: true, data} as ApiSuccess<typeof data>, {status: 200});
  } catch (error) {
    return NextResponse.json(
      {ok: false, error: "An unexpected error occurred"} as ApiError,
      {status: 500}
    );
  }
}

//POST /api/companies/[id]/contacts - Create contact for a company
export async function POST(
  request: NextRequest,
  {params}: {params: Promise<{id: string}>}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ok: false, error: "Unauthorized"} as ApiError, {status: 401});
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json({ok: false, error: "Profile not found"} as ApiError, {status: 404});
    }

    //Check permissions (manager or admin can create contacts)
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json({ok: false, error: "Forbidden"} as ApiError, {status: 403});
    }

    const {id: companyId} = await params;
    const body = await request.json();
    const {full_name, role_title, phone, whatsapp, email, is_primary, is_active} = body;

    //Validation
    if (!full_name) {
      return NextResponse.json(
        {ok: false, error: "Full name is required"} as ApiError,
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    //If setting as primary, unset other primary contacts for this company
    if (is_primary) {
      await supabase
        .from("contacts")
        .update({is_primary: false})
        .eq("company_id", companyId)
        .eq("is_test", profile.test_mode_enabled);
    }

    const {data, error} = await supabase
      .from("contacts")
      .insert({
        company_id: companyId,
        full_name,
        role_title,
        phone,
        whatsapp,
        email,
        is_primary: is_primary || false,
        is_active: is_active ?? true,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ok: false, error: error.message} as ApiError, {status: 500});
    }

    return NextResponse.json({ok: true, data} as ApiSuccess<typeof data>, {status: 201});
  } catch (error) {
    return NextResponse.json(
      {ok: false, error: "An unexpected error occurred"} as ApiError,
      {status: 500}
    );
  }
}

