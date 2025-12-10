import {NextRequest, NextResponse} from "next/server";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import {getCurrentUser, getCurrentProfile} from "@/lib/auth";
import {addTestModeFilter} from "@/lib/rbac";
import type {ApiResponse, PagedResult} from "@/lib/types";

type Company = {
  id: string;
  name: string;
  company_type: string;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  default_currency: string | null;
  is_active: boolean;
  is_test: boolean;
  created_at: string;
  updated_at: string;
};

//GET /api/companies - List companies with pagination
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Company[]>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Company[]>>(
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

    //Build query with test mode filter
    let query = supabase
      .from("companies")
      .select("*", {count: "exact"})
      .eq("is_test", profile.test_mode_enabled)
      .order("name", {ascending: true})
      .range(offset, offset + pageSize - 1);

    const {data, error, count} = await query;

    if (error) {
      return NextResponse.json<ApiResponse<Company[]>>(
        {ok: false, error: error.message},
        {status: 500}
      );
    }

    return NextResponse.json<PagedResult<Company>>({
      ok: true,
      data: (data as Company[]) || [],
      page,
      pageSize,
      total: count || 0,
    });
  } catch (error) {
    return NextResponse.json<ApiResponse<Company[]>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}

//POST /api/companies - Create new company
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Unauthorized"},
        {status: 401}
      );
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Profile not found"},
        {status: 401}
      );
    }

    //Check permissions (admin or manager can create companies)
    if (profile.role !== "admin" && profile.role !== "manager") {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Forbidden"},
        {status: 403}
      );
    }

    const body = await request.json();
    const {
      name,
      company_type,
      phone,
      email,
      whatsapp,
      website,
      address,
      city,
      country,
      default_currency,
    } = body;

    //Validation
    if (!name || !company_type) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: "Name and company_type are required"},
        {status: 400}
      );
    }

    const supabase = getSupabaseServerClient();

    const {data, error} = await supabase
      .from("companies")
      .insert({
        name,
        company_type,
        phone,
        email,
        whatsapp,
        website,
        address,
        city,
        country,
        default_currency,
        is_active: true,
        is_test: profile.test_mode_enabled,
        created_by: user.id,
        updated_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json<ApiResponse<Company>>(
        {ok: false, error: error.message},
        {status: 400}
      );
    }

    return NextResponse.json<ApiResponse<Company>>(
      {ok: true, data: data as Company},
      {status: 201}
    );
  } catch (error) {
    return NextResponse.json<ApiResponse<Company>>(
      {ok: false, error: "An unexpected error occurred"},
      {status: 500}
    );
  }
}
