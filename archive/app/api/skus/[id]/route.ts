import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse} from "@/lib/types";

type SKU = {
  id: string;
  sku_code: string;
  name: string;
  category: string;
  subcategory: string | null;
  grade_default: string | null;
  default_bale_weight_kg: number | null;
  default_pieces_per_bale: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

//GET /api/skus/[id] - Get SKU by ID
export async function GET(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("skus")
      .select("*")
      .eq("id", params.id)
      .single();

    if (error || !data) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "SKU not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<SKU>>({
      ok: true,
      data: data as SKU,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<SKU>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//PATCH /api/skus/[id] - Update SKU
export async function PATCH(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("skus")
      .update({
        ...body,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    if (!data) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "SKU not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<SKU>>({
      ok: true,
      data: data as SKU,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<SKU>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

