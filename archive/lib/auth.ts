import {getSupabaseServerClient} from "./supabaseServer";
import {supabaseAdmin} from "./supabaseAdmin";

export type UserRole = "admin" | "manager" | "warehouse_staff" | "accountant" | "viewer";

export interface Profile {
  id: string;
  full_name: string | null;
  role: UserRole;
  default_warehouse_id: string | null;
  preferred_supply_currency: "USD" | "KES" | "CNY";
  preferred_sales_currency: "USD" | "KES" | "CNY";
  preferred_reporting_currency: "USD" | "KES" | "CNY";
  test_mode_enabled: boolean;
  created_at: string;
  updated_at: string;
}

//Get current authenticated user
export async function getCurrentUser() {
  try {
    const supabase = getSupabaseServerClient();
    const {
      data: {user},
      error,
    } = await supabase.auth.getUser();

    if (error) {
      console.error("getCurrentUser error:", error.message);
      return null;
    }

    if (!user) {
      console.error("getCurrentUser: No user found");
      return null;
    }

    return user;
  } catch (err) {
    console.error("getCurrentUser exception:", err);
    return null;
  }
}

//Get current user's profile
export async function getCurrentProfile(): Promise<Profile | null> {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  const supabase = getSupabaseServerClient();
  const {data, error} = await supabase.from("profiles").select("*").eq("id", user.id).single();

  if (error || !data) {
    return null;
  }

  return data as Profile;
}

//Get profile by user ID (admin only)
export async function getProfileByUserId(userId: string): Promise<Profile | null> {
  const supabase = getSupabaseServerClient();
  const {data, error} = await supabase.from("profiles").select("*").eq("id", userId).single();

  if (error || !data) {
    return null;
  }

  return data as Profile;
}

//Bootstrap profile for a user (creates if doesn't exist)
export async function bootstrapProfile(userId: string): Promise<Profile | null> {
  const supabase = supabaseAdmin;

  //Check if profile exists
  const {data: existing} = await supabase.from("profiles").select("*").eq("id", userId).single();

  if (existing) {
    return existing as Profile;
  }

  //Create new profile with defaults
  const {data: newProfile, error} = await supabase
    .from("profiles")
    .insert({
      id: userId,
      role: "viewer",
      preferred_supply_currency: "USD",
      preferred_sales_currency: "KES",
      preferred_reporting_currency: "USD",
      test_mode_enabled: false,
    })
    .select()
    .single();

  if (error || !newProfile) {
    return null;
  }

  return newProfile as Profile;
}

