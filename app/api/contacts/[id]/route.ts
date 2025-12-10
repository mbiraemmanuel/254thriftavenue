import {NextRequest, NextResponse} from "next/server";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {addTestModeFilter} from "@/lib/rbac";

export type ApiSuccess<T> = {ok: true; data: T};
export type ApiError = {ok: false; error: string; code?: string};

//GET /api/contacts/[id] - Get contact by ID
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

    const {id} = await params;
    const supabase = getSupabaseServerClient();

    let query = supabase.from("contacts").select("*").eq("id", id);
    query = addTestModeFilter(query, profile.test_mode_enabled);

    const {data, error} = await query.single();

    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json({ok: false, error: "Contact not found"} as ApiError, {status: 404});
      }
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

//PATCH /api/contacts/[id] - Update contact
export async function PATCH(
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

    //Check permissions (manager or admin can update contacts)
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json({ok: false, error: "Forbidden"} as ApiError, {status: 403});
    }

    const {id} = await params;
    const body = await request.json();
    const supabase = getSupabaseServerClient();

    //Get current contact to check company_id
    const {data: currentContact} = await supabase
      .from("contacts")
      .select("company_id, is_primary")
      .eq("id", id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (!currentContact) {
      return NextResponse.json({ok: false, error: "Contact not found"} as ApiError, {status: 404});
    }

    //If setting as primary, unset other primary contacts for this company
    if (body.is_primary && !currentContact.is_primary) {
      await supabase
        .from("contacts")
        .update({is_primary: false})
        .eq("company_id", currentContact.company_id)
        .eq("is_test", profile.test_mode_enabled)
        .neq("id", id);
    }

    //Build update object
    const updateData: any = {
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    };

    if (body.full_name !== undefined) updateData.full_name = body.full_name;
    if (body.role_title !== undefined) updateData.role_title = body.role_title;
    if (body.phone !== undefined) updateData.phone = body.phone;
    if (body.whatsapp !== undefined) updateData.whatsapp = body.whatsapp;
    if (body.email !== undefined) updateData.email = body.email;
    if (body.is_primary !== undefined) updateData.is_primary = body.is_primary;
    if (body.is_active !== undefined) updateData.is_active = body.is_active;

    let query = supabase.from("contacts").update(updateData).eq("id", id);
    query = addTestModeFilter(query, profile.test_mode_enabled);

    const {data, error} = await query.select().single();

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

//DELETE /api/contacts/[id] - Delete contact
export async function DELETE(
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

    //Check permissions (manager or admin can delete contacts)
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json({ok: false, error: "Forbidden"} as ApiError, {status: 403});
    }

    const {id} = await params;
    const supabase = getSupabaseServerClient();

    let query = supabase.from("contacts").delete().eq("id", id);
    query = addTestModeFilter(query, profile.test_mode_enabled);

    const {error} = await query;

    if (error) {
      return NextResponse.json({ok: false, error: error.message} as ApiError, {status: 500});
    }

    return NextResponse.json({ok: true} as ApiSuccess<null>, {status: 200});
  } catch (error) {
    return NextResponse.json(
      {ok: false, error: "An unexpected error occurred"} as ApiError,
      {status: 500}
    );
  }
}

