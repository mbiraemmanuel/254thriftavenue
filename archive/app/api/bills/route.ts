import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {getLatestFxRate} from "@/lib/fx";
import type {ApiResponse, PagedResult, BillStatus} from "@/lib/types";

type Bill = {
  id: string;
  bill_number: string;
  company_id: string | null;
  shipment_id: string | null;
  issue_date: string;
  due_date: string | null;
  amount: number;
  currency_code: string | null;
  fx_rate_id: string | null;
  amount_reporting_currency: number | null;
  status: BillStatus;
  notes: string | null;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

//GET /api/bills - List bills with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Bill[]>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Bill[]>>(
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
    const companyId = searchParams.get("company_id");
    const shipmentId = searchParams.get("shipment_id");

    //Build query with test mode filter
    let query = supabase
      .from("bills")
      .select("*", {count: "exact"})
      .eq("is_test", profile.test_mode_enabled)
      .order("issue_date", {ascending: false})
      .range(offset, offset + pageSize - 1);

    if (status) {
      query = query.eq("status", status);
    }

    if (companyId) {
      query = query.eq("company_id", companyId);
    }

    if (shipmentId) {
      query = query.eq("shipment_id", shipmentId);
    }

    const {data, error, count} = await query;

    if (error) {
      return NextResponse.json<ApiResponse<Bill[]>>(
        {ok: false, error: error.message},
        {status: 500}
      );
    }

    return NextResponse.json<PagedResult<Bill>>({
      ok: true,
      data: (data as Bill[]) || [],
      page,
      pageSize,
      total: count || 0,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Bill[]>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//POST /api/bills - Create new bill
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Bill>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Bill>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions (admin, manager, accountant can create bills)
    if (
      profile.role !== "admin" &&
      profile.role !== "manager" &&
      profile.role !== "accountant"
    ) {
      return NextResponse.json<ApiResponse<Bill>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {
      bill_number,
      company_id,
      shipment_id,
      issue_date,
      due_date,
      amount,
      currency_code,
      notes,
      status = "draft",
    } = body;

    //Validation
    if (!bill_number || !issue_date || amount === undefined) {
      return NextResponse.json<ApiResponse<Bill>>(
        {ok: false, error: "bill_number, issue_date, and amount are required"},
        {status: 400}
      );
    }

    //Get FX rate if currency is provided
    let fxRateId: string | null = null;
    let amountReportingCurrency: number | null = null;

    if (currency_code && amount) {
      const fxRate = await getLatestFxRate();
      if (fxRate) {
        fxRateId = fxRate.id;
        //Placeholder - would convert based on currency and reporting currency
        amountReportingCurrency = amount;
      }
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("bills")
      .insert({
        bill_number,
        company_id,
        shipment_id,
        issue_date,
        due_date,
        amount,
        currency_code,
        fx_rate_id: fxRateId,
        amount_reporting_currency: amountReportingCurrency,
        status,
        notes,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<Bill>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<Bill>>(
      {ok: true, data: data as Bill},
      {status: 201}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<Bill>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

