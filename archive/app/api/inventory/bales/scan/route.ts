import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse} from "@/lib/types";

type Bale = {
  id: string;
  bale_code: string;
  sku_id: string;
  grade: string | null;
  warehouse_id: string | null;
  status: string;
  bale_weight_kg: number | null;
  sku?: {
    id: string;
    sku_code: string;
    name: string;
    category: string;
  };
  warehouse?: {
    id: string;
    name: string;
  };
};

//POST /api/inventory/bales/scan - Scan bale by barcode
//Returns bale information for display in UI
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Bale>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Bale>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    const body = await request.json();
    const {bale_code} = body;

    if (!bale_code) {
      return NextResponse.json<ApiResponse<Bale>>(
        {ok: false, error: "bale_code is required"},
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    //Get bale with related data
    const {data: bale, error: baleError} = await supabase
      .from("bales")
      .select(
        "id, bale_code, sku_id, grade, warehouse_id, status, bale_weight_kg"
      )
      .eq("bale_code", bale_code)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (baleError || !bale) {
      return NextResponse.json<ApiResponse<Bale>>(
        {ok: false, error: "Bale not found"},
        {status: 404}
      );
    }

    //Get SKU info
    const {data: sku} = await supabase
      .from("skus")
      .select("id, sku_code, name, category")
      .eq("id", (bale as Bale).sku_id)
      .single();

    //Get warehouse info if exists
    let warehouse = null;
    if ((bale as Bale).warehouse_id) {
      const {data: warehouseData} = await supabase
        .from("warehouses")
        .select("id, name")
        .eq("id", (bale as Bale).warehouse_id)
        .single();
      warehouse = warehouseData;
    }

    const result: Bale = {
      ...(bale as Bale),
      sku: sku as Bale["sku"],
      warehouse: warehouse as Bale["warehouse"],
    };

    return NextResponse.json<ApiResponse<Bale>>({
      ok: true,
      data: result,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Bale>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

