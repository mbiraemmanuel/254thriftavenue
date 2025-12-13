import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import type {ApiResponse} from "@/lib/types";

//POST /api/shipments/[id]/receive - Receive inbound shipment (scan bales)
//This is the core receiving workflow for inbound shipments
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

    //Check permissions (warehouse_staff, manager, admin can receive)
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
    const {bale_code, sku_id, grade, bale_weight_kg, warehouse_id} = body;

    //Validation
    if (!bale_code || !sku_id) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "bale_code and sku_id are required"},
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    //Verify shipment exists and is inbound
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

    if (shipment.direction !== "inbound") {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Only inbound shipments can be received"},
        {status: 400}
      );
    }

    //Use admin client for transaction
    //Check if bale already exists
    const {data: existingBale} = await supabaseAdmin
      .from("bales")
      .select("id")
      .eq("bale_code", bale_code)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (existingBale) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Bale code already exists"},
        {status: 400}
      );
    }

    //Create bale
    const targetWarehouseId = warehouse_id || shipment.warehouse_id || profile.default_warehouse_id;

    if (!targetWarehouseId) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "warehouse_id is required"},
        {status: 400}
      );
    }

    const {data: newBale, error: baleError} = await supabaseAdmin
      .from("bales")
      .insert({
        bale_code,
        sku_id,
        grade,
        warehouse_id: targetWarehouseId,
        status: "in_stock",
        bale_weight_kg,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (baleError) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: baleError.message},
        {status: 400}
      );
    }

    //Find or create shipment line for this SKU
    const {data: shipmentLine} = await supabaseAdmin
      .from("shipment_lines")
      .select("id, quantity")
      .eq("shipment_id", params.id)
      .eq("sku_id", sku_id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (shipmentLine) {
      //Update existing line to link bale
      await supabaseAdmin
        .from("shipment_lines")
        .update({
          bale_id: newBale.id,
          quantity: (shipmentLine.quantity || 0) + 1,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", shipmentLine.id);
    } else {
      //Create new shipment line
      await supabaseAdmin.from("shipment_lines").insert({
        shipment_id: params.id,
        sku_id,
        bale_id: newBale.id,
        quantity: 1,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      });
    }

    //Create inventory movement (in)
    await supabaseAdmin.from("inventory_movements").insert({
      bale_id: newBale.id,
      warehouse_id: targetWarehouseId,
      movement_type: "in",
      related_shipment_id: params.id,
      related_deal_id: shipment.deal_id,
      movement_reason: "receiving",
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

