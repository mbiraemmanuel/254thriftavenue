import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {getLatestFxRate} from "@/lib/fx";
import type {ApiResponse, PagedResult, DealType, DealStage} from "@/lib/types";

type Deal = {
  id: string;
  deal_number: string;
  title: string;
  company_id: string;
  deal_type: DealType;
  stage: DealStage;
  owner_user_id: string | null;
  expected_close_date: string | null;
  close_date: string | null;
  currency_code: string | null;
  amount: number | null;
  fx_rate_id: string | null;
  amount_reporting_currency: number | null;
  source: string | null;
  notes: string | null;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

//GET /api/deals - List deals with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Deal[]>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Deal[]>>(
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
    const dealType = searchParams.get("deal_type");
    const stage = searchParams.get("stage");

    //Build query with test mode filter
    let query = supabase
      .from("deals")
      .select("*", {count: "exact"})
      .eq("is_test", profile.test_mode_enabled)
      .order("created_at", {ascending: false})
      .range(offset, offset + pageSize - 1);

    if (dealType) {
      query = query.eq("deal_type", dealType);
    }

    if (stage) {
      query = query.eq("stage", stage);
    }

    const {data, error, count} = await query;

    if (error) {
      return NextResponse.json<ApiResponse<Deal[]>>(
        {ok: false, error: error.message},
        {status: 500}
      );
    }

    return NextResponse.json<PagedResult<Deal>>({
      ok: true,
      data: (data as Deal[]) || [],
      page,
      pageSize,
      total: count || 0,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Deal[]>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//POST /api/deals - Create new deal
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Deal>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Deal>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions (admin, manager, warehouse_staff can create deals)
    if (
      profile.role !== "admin" &&
      profile.role !== "manager" &&
      profile.role !== "warehouse_staff"
    ) {
      return NextResponse.json<ApiResponse<Deal>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {
      deal_number,
      title,
      company_id,
      deal_type,
      stage = "lead",
      owner_user_id,
      expected_close_date,
      close_date,
      currency_code,
      amount,
      source,
      notes,
    } = body;

    //Validation
    if (!deal_number || !title || !company_id || !deal_type) {
      return NextResponse.json<ApiResponse<Deal>>(
        {ok: false, error: "deal_number, title, company_id, and deal_type are required"},
        {status: 400}
      );
    }

    //Get FX rate for today if currency is provided
    let fxRateId: string | null = null;
    let amountReportingCurrency: number | null = null;

    if (currency_code && amount) {
      const fxRate = await getLatestFxRate();
      if (fxRate) {
        fxRateId = fxRate.id;
        //Simple conversion - in real implementation, use convertToReportingCurrency
        amountReportingCurrency = amount; //Placeholder - would convert based on currency
      }
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("deals")
      .insert({
        deal_number,
        title,
        company_id,
        deal_type,
        stage,
        owner_user_id: owner_user_id || user.id,
        expected_close_date,
        close_date,
        currency_code,
        amount,
        fx_rate_id: fxRateId,
        amount_reporting_currency: amountReportingCurrency,
        source,
        notes,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<Deal>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<Deal>>(
      {ok: true, data: data as Deal},
      {status: 201}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<Deal>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}
