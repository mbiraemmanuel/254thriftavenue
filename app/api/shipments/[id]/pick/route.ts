import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import type {ApiResponse} from "@/lib/types";

//POST /api/shipments/[id]/pick - Pick bale for outbound shipment
//This is the core picking workflow for outbound shipments
export async function POST(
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
    if (
      profile.role !== "admin" &&
      profile.role !== "manager" &&
      profile.role !== "warehouse_staff"
    ) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {bale_code, deal_line_id} = body;

    //Validation
    if (!bale_code) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "bale_code is required"},
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    //Verify shipment exists and is outbound
    const {data: shipment} = await supabase
      .from("shipments")
      .select("id, direction, status, warehouse_id, deal_id")
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (!shipment) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Shipment not found"},
        {status: 404}
      );
    }

    if (shipment.direction !== "outbound") {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Only outbound shipments can pick bales"},
        {status: 400}
      );
    }

    //Find bale
    const {data: bale} = await supabaseAdmin
      .from("bales")
      .select("id, bale_code, sku_id, status, warehouse_id")
      .eq("bale_code", bale_code)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (!bale) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Bale not found"},
        {status: 404}
      );
    }

    if (bale.status !== "in_stock") {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: `Bale is not available (status: ${bale.status})`},
        {status: 400}
      );
    }

    //Verify warehouse match if shipment has warehouse
    if (shipment.warehouse_id && bale.warehouse_id !== shipment.warehouse_id) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Bale is not in the correct warehouse"},
        {status: 400}
      );
    }

    //Get or create shipment line
    let shipmentLine;
    const {data: existingLine} = await supabaseAdmin
      .from("shipment_lines")
      .select("id, quantity, sku_id")
      .eq("shipment_id", params.id)
      .eq("bale_id", bale.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (existingLine) {
      //Bale already in this shipment
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Bale already added to this shipment"},
        {status: 400}
      );
    }

    //Find or create shipment line for this SKU
    const {data: skuLine} = await supabaseAdmin
      .from("shipment_lines")
      .select("id, quantity, deal_line_id")
      .eq("shipment_id", params.id)
      .eq("sku_id", bale.sku_id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (skuLine) {
      //Update existing line
      await supabaseAdmin
        .from("shipment_lines")
        .update({
          bale_id: bale.id,
          quantity: (skuLine.quantity || 0) + 1,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", skuLine.id);
      shipmentLine = {...skuLine, bale_id: bale.id};
    } else {
      //Create new shipment line
      const {data: newLine} = await supabaseAdmin
        .from("shipment_lines")
        .insert({
          shipment_id: params.id,
          deal_line_id: deal_line_id || null,
          sku_id: bale.sku_id,
          bale_id: bale.id,
          quantity: 1,
          is_test: profile.test_mode_enabled,
          created_by: user.id,
          updated_by: user.id,
        })
        .select()
        .single();
      shipmentLine = newLine;
    }

    //Update bale status to reserved
    await supabaseAdmin
      .from("bales")
      .update({
        status: "reserved",
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", bale.id);

    //Create inventory movement (out) - will be finalized when shipment is delivered
    await supabaseAdmin.from("inventory_movements").insert({
      bale_id: bale.id,
      warehouse_id: bale.warehouse_id,
      movement_type: "out",
      related_shipment_id: params.id,
      related_deal_id: shipment.deal_id,
      movement_reason: "picking",
      quantity: 1,
      movement_date: new Date().toISOString(),
      is_test: profile.test_mode_enabled,
      created_by: user.id,
      updated_by: user.id,
    });

    //Update shipment status if needed
    if (shipment.status === "planned") {
      await supabaseAdmin
        .from("shipments")
        .update({
          status: "in_transit",
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", params.id);
    }

    return NextResponse.json<ApiResponse<void>>(
      {ok: true, data: undefined},
      {status: 200}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<void>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

