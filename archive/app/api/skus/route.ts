import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse, PagedResult} from "@/lib/types";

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

//GET /api/skus - List SKUs with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<SKU[]>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const supabase = getSupabaseServerClient();

    //Parse query params
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = Math.min(parseInt(searchParams.get("pageSize") || "25", 10), 100);
    const offset = (page - 1) * pageSize;

    //Build query
    let query = supabase
      .from("skus")
      .select("*", {count: "exact"})
      .order("sku_code", {ascending: true})
      .range(offset, offset + pageSize - 1);

    const {data, error, count} = await query;

    if (error) {
      return NextResponse.json<ApiResponse<SKU[]>>(
        {ok: false, error: error.message},
        {status: 500}
      );
    }

    return NextResponse.json<PagedResult<SKU>>({
      ok: true,
      data: (data as SKU[]) || [],
      page,
      pageSize,
      total: count || 0,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<SKU[]>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//POST /api/skus - Create new SKU
export async function POST(request: NextRequest) {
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

    //Check permissions (admin or manager can create SKUs)
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {
      sku_code,
      name,
      category,
      subcategory,
      grade_default,
      default_bale_weight_kg,
      default_pieces_per_bale,
    } = body;

    //Validation
    if (!sku_code || !name || !category) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: "sku_code, name, and category are required"},
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("skus")
      .insert({
        sku_code,
        name,
        category,
        subcategory,
        grade_default,
        default_bale_weight_kg,
        default_pieces_per_bale,
        is_active: true,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<SKU>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<SKU>>(
      {ok: true, data: data as SKU},
      {status: 201}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<SKU>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

