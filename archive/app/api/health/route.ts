import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  try {
    // Test Supabase connection
    const { data, error } = await supabaseAdmin.from("currencies").select("count").limit(1);
    
    if (error) {
      return NextResponse.json(
        { ok: false, error: "Database connection failed", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "API is healthy",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

