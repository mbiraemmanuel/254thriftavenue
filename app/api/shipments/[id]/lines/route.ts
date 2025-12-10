import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import type {ApiResponse} from "@/lib/types";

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

//POST /api/shipments/[id]/lines - Add shipment line
export async function POST(
  request: NextRequest,
  {params}: {params: {id: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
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
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {deal_line_id, sku_id, bale_id, quantity} = body;

    //Validation
    if (!sku_id || !quantity || quantity <= 0) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "sku_id and quantity (greater than 0) are required"},
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    //Verify shipment exists
    const {data: shipment} = await supabase
      .from("shipments")
      .select("direction, status")
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (!shipment) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "Shipment not found"},
        {status: 404}
      );
    }

    //For outbound shipments, verify bale exists and is available
    if (shipment.direction === "outbound" && bale_id) {
      const {data: bale} = await supabase
        .from("bales")
        .select("id, status, warehouse_id, sku_id")
        .eq("id", bale_id)
        .eq("is_test", profile.test_mode_enabled)
        .single();

      if (!bale) {
        return NextResponse.json<ApiResponse<ShipmentLine>>(
          {ok: false, error: "Bale not found"},
          {status: 404}
        );
      }

      if (bale.status !== "in_stock") {
        return NextResponse.json<ApiResponse<ShipmentLine>>(
          {ok: false, error: `Bale is not available (status: ${bale.status})`},
          {status: 400}
        );
      }

      if (bale.sku_id !== sku_id) {
        return NextResponse.json<ApiResponse<ShipmentLine>>(
          {ok: false, error: "Bale SKU does not match shipment line SKU"},
          {status: 400}
        );
      }
    }

    const {data, error} = await supabase
      .from("shipment_lines")
      .insert({
        shipment_id: params.id,
        deal_line_id,
        sku_id,
        bale_id,
        quantity,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<ShipmentLine>>(
      {ok: true, data: data as ShipmentLine},
      {status: 201}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<ShipmentLine>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//PATCH /api/shipments/[id]/lines/[lineId] - Update shipment line
export async function PATCH(
  request: NextRequest,
  {params}: {params: {id: string; lineId?: string}}
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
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
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const lineId = params.lineId || body.id;

    if (!lineId) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "lineId is required"},
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("shipment_lines")
      .update({
        ...body,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", lineId)
      .eq("shipment_id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    if (!data) {
      return NextResponse.json<ApiResponse<ShipmentLine>>(
        {ok: false, error: "Shipment line not found"},
        {status: 404}
      );
    }

    return NextResponse.json<ApiResponse<ShipmentLine>>({
      ok: true,
      data: data as ShipmentLine,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<ShipmentLine>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

