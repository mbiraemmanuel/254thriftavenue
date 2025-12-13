import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {getLatestFxRate} from "@/lib/fx";
import type {ApiResponse} from "@/lib/types";

type DealLine = {
  id: string;
  deal_id: string;
  sku_id: string;
  warehouse_id: string | null;
  quantity: number;
  unit_price_amount: number | null;
  unit_price_currency: string | null;
  line_total_amount: number | null;
  fx_rate_id: string | null;
  line_total_reporting_currency: number | null;
  status: string;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

//POST /api/deals/[id]/lines - Add deal line
export async function POST(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<DealLine>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<DealLine>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions
    if (
      profile.role !== "admin" &&
      profile.role !== "manager" &&
      profile.role !== "warehouse_staff"
    ) {
      return NextResponse.json<ApiResponse<DealLine>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {sku_id, warehouse_id, quantity, unit_price_amount, unit_price_currency} = body;

    //Validation
    if (!sku_id || !quantity || quantity <= 0) {
      return NextResponse.json<ApiResponse<DealLine>>(
        {ok: false, error: "sku_id and quantity (greater than 0) are required"},
        {status: 400}
      );
    }

    //Get FX rate if price is provided
    let fxRateId: string | null = null;
    let lineTotalReportingCurrency: number | null = null;
    const lineTotalAmount = unit_price_amount && quantity ? unit_price_amount * quantity : null;

    if (unit_price_currency && lineTotalAmount) {
      const fxRate = await getLatestFxRate();
      if (fxRate) {
        fxRateId = fxRate.id;
        //Placeholder - would convert based on currency
        lineTotalReportingCurrency = lineTotalAmount;
      }
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("deal_lines")
      .insert({
        deal_id: params.id,
        sku_id,
        warehouse_id,
        quantity,
        unit_price_amount,
        unit_price_currency,
        line_total_amount: lineTotalAmount,
        fx_rate_id: fxRateId,
        line_total_reporting_currency: lineTotalReportingCurrency,
        status: "open",
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<DealLine>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<DealLine>>(
      {ok: true, data: data as DealLine},
      {status: 201}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<DealLine>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}
