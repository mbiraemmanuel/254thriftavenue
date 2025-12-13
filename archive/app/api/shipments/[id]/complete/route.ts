import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import type {ApiResponse} from "@/lib/types";

//POST /api/shipments/[id]/complete - Mark shipment as delivered and update deal lines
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

    const supabase = getSupabaseServerClient();

    //Get shipment with lines
    const {data: shipment} = await supabase
      .from("shipments")
      .select("id, direction, deal_id, status")
      .eq("id", params.id)
      .eq("is_test", profile.test_mode_enabled)
      .single();

    if (!shipment) {
      return NextResponse.json<ApiResponse<void>>(
        {ok: false, error: "Shipment not found"},
        {status: 404}
      );
    }

    //Get shipment lines
    const {data: shipmentLines} = await supabase
      .from("shipment_lines")
      .select("id, deal_line_id, quantity")
      .eq("shipment_id", params.id)
      .eq("is_test", profile.test_mode_enabled);

    //Update shipment status
    await supabaseAdmin
      .from("shipments")
      .update({
        status: "delivered",
        arrival_date: new Date().toISOString().split("T")[0],
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", params.id);

    //Update deal lines if shipment is linked to a deal
    if (shipment.deal_id && shipmentLines) {
      for (const line of shipmentLines) {
        if (line.deal_line_id) {
          //Get current deal line status
          const {data: dealLine} = await supabaseAdmin
            .from("deal_lines")
            .select("id, quantity, status")
            .eq("id", line.deal_line_id)
            .eq("is_test", profile.test_mode_enabled)
            .single();

          if (dealLine) {
            //Calculate total fulfilled quantity for this deal line
            const {data: fulfilledLines} = await supabaseAdmin
              .from("shipment_lines")
              .select("quantity")
              .eq("deal_line_id", line.deal_line_id)
              .eq("is_test", profile.test_mode_enabled);

            const totalFulfilled = fulfilledLines?.reduce((sum, l) => sum + (l.quantity || 0), 0) || 0;

            //Update deal line status
            let newStatus = "open";
            if (totalFulfilled >= dealLine.quantity) {
              newStatus = "fulfilled";
            } else if (totalFulfilled > 0) {
              newStatus = "partial";
            }

            await supabaseAdmin
              .from("deal_lines")
              .update({
                status: newStatus,
                updated_by: user.id,
                updated_at: new Date().toISOString(),
              })
              .eq("id", line.deal_line_id);
          }
        }
      }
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

