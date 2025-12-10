import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse, PagedResult, ShipmentDirection, ShipmentStatus} from "@/lib/types";

type Shipment = {
  id: string;
  shipment_number: string;
  deal_id: string | null;
  company_id: string;
  warehouse_id: string | null;
  direction: ShipmentDirection;
  status: ShipmentStatus;
  planned_ship_date: string | null;
  actual_ship_date: string | null;
  arrival_date: string | null;
  reference_code: string | null;
  notes: string | null;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

//GET /api/shipments - List shipments with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Shipment[]>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Shipment[]>>(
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
    const direction = searchParams.get("direction");
    const status = searchParams.get("status");
    const dealId = searchParams.get("deal_id");

    //Build query with test mode filter
    let query = supabase
      .from("shipments")
      .select("*", {count: "exact"})
      .eq("is_test", profile.test_mode_enabled)
      .order("created_at", {ascending: false})
      .range(offset, offset + pageSize - 1);

    if (direction) {
      query = query.eq("direction", direction);
    }

    if (status) {
      query = query.eq("status", status);
    }

    if (dealId) {
      query = query.eq("deal_id", dealId);
    }

    const {data, error, count} = await query;

    if (error) {
      return NextResponse.json<ApiResponse<Shipment[]>>(
        {ok: false, error: error.message},
        {status: 500}
      );
    }

    return NextResponse.json<PagedResult<Shipment>>({
      ok: true,
      data: (data as Shipment[]) || [],
      page,
      pageSize,
      total: count || 0,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Shipment[]>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//POST /api/shipments - Create new shipment
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Shipment>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Shipment>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions (admin, manager, warehouse_staff can create shipments)
    if (
      profile.role !== "admin" &&
      profile.role !== "manager" &&
      profile.role !== "warehouse_staff"
    ) {
      return NextResponse.json<ApiResponse<Shipment>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {
      shipment_number,
      deal_id,
      company_id,
      warehouse_id,
      direction,
      status = "planned",
      planned_ship_date,
      actual_ship_date,
      arrival_date,
      reference_code,
      notes,
    } = body;

    //Validation
    if (!shipment_number || !company_id || !direction) {
      return NextResponse.json<ApiResponse<Shipment>>(
        {ok: false, error: "shipment_number, company_id, and direction are required"},
        {status: 400}
      );
    }

    //If deal_id is provided, validate direction matches deal type
    if (deal_id) {
      const supabase = getSupabaseServerClient();
      const {data: deal} = await supabase
        .from("deals")
        .select("deal_type")
        .eq("id", deal_id)
        .eq("is_test", profile.test_mode_enabled)
        .single();

      if (deal) {
        if (deal.deal_type === "purchase" && direction !== "inbound") {
          return NextResponse.json<ApiResponse<Shipment>>(
            {ok: false, error: "Purchase deals must have inbound shipments"},
            {status: 400}
          );
        }
        if (deal.deal_type === "sale" && direction !== "outbound") {
          return NextResponse.json<ApiResponse<Shipment>>(
            {ok: false, error: "Sale deals must have outbound shipments"},
            {status: 400}
          );
        }
      }
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("shipments")
      .insert({
        shipment_number,
        deal_id,
        company_id,
        warehouse_id,
        direction,
        status,
        planned_ship_date,
        actual_ship_date,
        arrival_date,
        reference_code,
        notes,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<Shipment>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<Shipment>>(
      {ok: true, data: data as Shipment},
      {status: 201}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<Shipment>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

