import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse, PagedResult} from "@/lib/types";

type Bale = {
  id: string;
  bale_code: string;
  sku_id: string;
  grade: string | null;
  warehouse_id: string | null;
  status: string;
  bale_weight_kg: number | null;
  created_at: string;
};

//GET /api/inventory/bales - List bales with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Bale[]>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Bale[]>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    const supabase = getSupabaseServerClient();

    //Parse query params
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = Math.min(parseInt(searchParams.get("pageSize") || "25", 10), 100);
    const offset = (page - 1) * pageSize;
    const status = searchParams.get("status");
    const warehouseId = searchParams.get("warehouse_id");
    const skuId = searchParams.get("sku_id");

    //Build query with test mode filter
    let query = supabase
      .from("bales")
      .select("*", {count: "exact"})
      .eq("is_test", profile.test_mode_enabled)
      .order("created_at", {ascending: false})
      .range(offset, offset + pageSize - 1);

    if (status) {
      query = query.eq("status", status);
    }

    if (warehouseId) {
      query = query.eq("warehouse_id", warehouseId);
    }

    if (skuId) {
      query = query.eq("sku_id", skuId);
    }

    const {data, error, count} = await query;

    if (error) {
      return NextResponse.json<ApiResponse<Bale[]>>(
        {ok: false, error: error.message},
        {status: 500}
      );
    }

    return NextResponse.json<PagedResult<Bale>>({
      ok: true,
      data: (data as Bale[]) || [],
      page,
      pageSize,
      total: count || 0,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Bale[]>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

