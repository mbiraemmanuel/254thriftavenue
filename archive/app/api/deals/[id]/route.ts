import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse} from "@/lib/types";

type Deal = {
  id: string;
  deal_number: string;
  title: string;
  company_id: string;
  deal_type: string;
  stage: string;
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

type DealWithLines = Deal & {
  deal_lines: DealLine[];
  company?: {
    id: string;
    name: string;
    company_type: string;
  };
};

//GET /api/deals/[id] - Get deal by ID with deal lines
export async function GET(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<DealWithLines>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<DealWithLines>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    const supabase = getSupabaseServerClient();

    //Get deal
    const {data: deal, error: dealError} = await supabase
      .from("deals")
      .select("*")
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (dealError || !deal) {
      return NextResponse.json<ApiResponse<DealWithLines>>(
        {ok: false, error: "Deal not found"},
        {status: 404}
      );
    }

    //Get deal lines
    const {data: dealLines, error: linesError} = await supabase
      .from("deal_lines")
      .select("*")
      .eq("deal_id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .order("created_at", {ascending: true});

    //Get company info
    const {data: company} = await supabase
      .from("companies")
      .select("id, name, company_type")
      .eq("id", (deal as Deal).company_id)
      .single();

    const result: DealWithLines = {
      ...(deal as Deal),
      deal_lines: (dealLines as DealLine[]) || [],
      company: company as DealWithLines["company"],
    };

    return NextResponse.json<ApiResponse<DealWithLines>>({
      ok: true,
      data: result,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<DealWithLines>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//PATCH /api/deals/[id] - Update deal
export async function PATCH(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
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

    //Check permissions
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
    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("deals")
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
      return NextResponse.json<ApiResponse<Deal>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    if (!data) {
      return NextResponse.json<ApiResponse<Deal>>(
        {ok: false, error: "Deal not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<Deal>>({
      ok: true,
      data: data as Deal,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Deal>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}
