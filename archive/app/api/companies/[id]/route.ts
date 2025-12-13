import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse} from "@/lib/types";

type Company = {
  id: string;
  name: string;
  company_type: string;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  default_currency: string | null;
  is_active: boolean;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

//GET /api/companies/[id] - Get company by ID
export async function GET(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("companies")
      .select("*")
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (error || !data) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Company not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<Company>>({
      ok: true,
      data: data as Company,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Company>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//PATCH /api/companies/[id] - Update company
export async function PATCH(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("companies")
      .update({
        ...body,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    if (!data) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Company not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<Company>>({
      ok: true,
      data: data as Company,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Company>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//DELETE /api/companies/[id] - Delete company (soft delete via is_active)
export async function DELETE(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const supabase = getSupabaseServerClient();

    //Soft delete by setting is_active = false
    const {error} = await supabase
      .from("companies")
      .update({
        is_active: false,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled);

    if (error) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<void>>({ok: true, data: undefined});
  } catch (error) {
    return NextResponse.json<ApiResponse<void>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}
