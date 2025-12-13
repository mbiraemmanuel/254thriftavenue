import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse, BillStatus} from "@/lib/types";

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

type BillWithRelations = Bill & {
  company?: {
    id: string;
    name: string;
  };
  shipment?: {
    id: string;
    shipment_number: string;
  };
};

//GET /api/bills/[id] - Get bill by ID
export async function GET(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<BillWithRelations>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<BillWithRelations>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    const supabase = getSupabaseServerClient();

    //Get bill
    const {data: bill, error: billError} = await supabase
      .from("bills")
      .select("*")
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (billError || !bill) {
      return NextResponse.json<ApiResponse<BillWithRelations>>(
        {ok: false, error: "Bill not found"},
        {status: 404}
      );
    }

    //Get company if exists
    let company = null;
    if ((bill as Bill).company_id) {
      const {data: companyData} = await supabase
        .from("companies")
        .select("id, name")
        .eq("id", (bill as Bill).company_id)
        .single();
      company = companyData;
    }

    //Get shipment if exists
    let shipment = null;
    if ((bill as Bill).shipment_id) {
      const {data: shipmentData} = await supabase
        .from("shipments")
        .select("id, shipment_number")
        .eq("id", (bill as Bill).shipment_id)
        .single();
      shipment = shipmentData;
    }

    const result: BillWithRelations = {
      ...(bill as Bill),
      company: company as BillWithRelations["company"],
      shipment: shipment as BillWithRelations["shipment"],
    };

    return NextResponse.json<ApiResponse<BillWithRelations>>({
      ok: true,
      data: result,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<BillWithRelations>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//PATCH /api/bills/[id] - Update bill
export async function PATCH(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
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

    //Check permissions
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
    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("bills")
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
      return NextResponse.json<ApiResponse<Bill>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    if (!data) {
      return NextResponse.json<ApiResponse<Bill>>(
        {ok: false, error: "Bill not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<Bill>>({
      ok: true,
      data: data as Bill,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Bill>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//DELETE /api/bills/[id] - Delete bill (soft delete via status)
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

    //Soft delete by setting status to cancelled
    const {error} = await supabase
      .from("bills")
      .update({
        status: "cancelled",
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

