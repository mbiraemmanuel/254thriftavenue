import {supabaseAdmin} from "./supabaseAdmin";

export interface DailyFxRate {
  id: string;
  rate_date: string;
  usd_to_kes: number | null;
  usd_to_cny: number | null;
  kes_to_cny: number | null;
  created_at: string;
  updated_at: string;
}

//Get FX rate for a specific date
export async function getFxRateForDate(rateDate: Date | string): Promise<DailyFxRate | null> {
  const dateStr = typeof rateDate === "string" ? rateDate : rateDate.toISOString().split("T")[0];

  const {data, error} = await supabaseAdmin
    .from("daily_fx_rates")
    .select("*")
    .eq("rate_date", dateStr)
    .single();

  if (error || !data) {
    return null;
  }

  return data as DailyFxRate;
}

//Get latest FX rate
export async function getLatestFxRate(): Promise<DailyFxRate | null> {
  const {data, error} = await supabaseAdmin
    .from("daily_fx_rates")
    .select("*")
    .order("rate_date", {ascending: false})
    .limit(1)
    .single();

  if (error || !data) {
    return null;
  }

  return data as DailyFxRate;
}

//Convert amount from one currency to another using FX rates
export function convertCurrency(
  amount: number,
  fromCurrency: "USD" | "KES" | "CNY",
  toCurrency: "USD" | "KES" | "CNY",
  fxRate: DailyFxRate
): number {
  if (fromCurrency === toCurrency) {
    return amount;
  }

  //Convert to USD first if needed
  let usdAmount = amount;
  if (fromCurrency === "KES") {
    usdAmount = amount / (fxRate.usd_to_kes || 1);
  } else if (fromCurrency === "CNY") {
    usdAmount = amount / (fxRate.usd_to_cny || 1);
  }

  //Convert from USD to target currency
  if (toCurrency === "KES") {
    return usdAmount * (fxRate.usd_to_kes || 1);
  } else if (toCurrency === "CNY") {
    return usdAmount * (fxRate.usd_to_cny || 1);
  }

  return usdAmount;
}

//Convert amount to reporting currency
export function convertToReportingCurrency(
  amount: number,
  fromCurrency: "USD" | "KES" | "CNY",
  reportingCurrency: "USD" | "KES" | "CNY",
  fxRate: DailyFxRate
): number {
  return convertCurrency(amount, fromCurrency, reportingCurrency, fxRate);
}

