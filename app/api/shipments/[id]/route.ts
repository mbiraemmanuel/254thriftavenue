import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse, ShipmentStatus} from "@/lib/types";

type Shipment = {
  id: string;
  shipment_number: string;
  deal_id: string | null;
  company_id: string;
  warehouse_id: string | null;
  direction: string;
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

type ShipmentLine = {
  id: string;
  shipment_id: string;
  deal_line_id: string | null;
  sku_id: string;
  bale_id: string | null;
  quantity: number;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

type ShipmentWithLines = Shipment & {
  shipment_lines: ShipmentLine[];
  company?: {
    id: string;
    name: string;
    company_type: string;
  };
  deal?: {
    id: string;
    deal_number: string;
    title: string;
    deal_type: string;
  };
};

//GET /api/shipments/[id] - Get shipment by ID with lines
export async function GET(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<ShipmentWithLines>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<ShipmentWithLines>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    const supabase = getSupabaseServerClient();

    //Get shipment
    const {data: shipment, error: shipmentError} = await supabase
      .from("shipments")
      .select("*")
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (shipmentError || !shipment) {
      return NextResponse.json<ApiResponse<ShipmentWithLines>>(
        {ok: false, error: "Shipment not found"},
        {status: 404}
      );
    }

    //Get shipment lines
    const {data: shipmentLines, error: linesError} = await supabase
      .from("shipment_lines")
      .select("*")
      .eq("shipment_id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .order("created_at", {ascending: true});

    //Get company info
    const {data: company} = await supabase
      .from("companies")
      .select("id, name, company_type")
      .eq("id", (shipment as Shipment).company_id)
      .single();

    //Get deal info if deal_id exists
    let deal = null;
    if ((shipment as Shipment).deal_id) {
      const {data: dealData} = await supabase
        .from("deals")
        .select("id, deal_number, title, deal_type")
        .eq("id", (shipment as Shipment).deal_id)
        .single();
      deal = dealData;
    }

    const result: ShipmentWithLines = {
      ...(shipment as Shipment),
      shipment_lines: (shipmentLines as ShipmentLine[]) || [],
      company: company as ShipmentWithLines["company"],
      deal: deal as ShipmentWithLines["deal"],
    };

    return NextResponse.json<ApiResponse<ShipmentWithLines>>({
      ok: true,
      data: result,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<ShipmentWithLines>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//PATCH /api/shipments/[id] - Update shipment
export async function PATCH(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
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

    //Check permissions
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
    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("shipments")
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
      return NextResponse.json<ApiResponse<Shipment>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    if (!data) {
      return NextResponse.json<ApiResponse<Shipment>>(
        {ok: false, error: "Shipment not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<Shipment>>({
      ok: true,
      data: data as Shipment,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Shipment>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

