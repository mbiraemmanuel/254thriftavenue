import {getCurrentProfile} from "@/lib/auth";
import {canManageSales} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import DataTable from "@/components/DataTable";

type Deal = {
  id: string;
  deal_number: string;
  title: string;
  deal_type: string;
  stage: string;
  company_id: string;
  amount: number | null;
  currency_code: string | null;
  created_at: string;
};

type Company = {
  id: string;
  name: string;
};

async function getDeals(profile: Awaited<ReturnType<typeof getCurrentProfile>>) {
  if (!profile) return [];

  const supabase = getSupabaseServerClient();
  const {data, error} = await supabase
    .from("deals")
    .select("id, deal_number, title, deal_type, stage, company_id, amount, currency_code, created_at")
    .eq("is_test", profile.test_mode_enabled)
    .order("created_at", {ascending: false})
    .limit(50);

  if (error || !data) {
    return [];
  }

  //Get company names
  const companyIds = [...new Set(data.map((d) => d.company_id))];
  const {data: companies} = await supabase
    .from("companies")
    .select("id, name")
    .in("id", companyIds);

  const companyMap = new Map((companies || []).map((c) => [c.id, c.name]));

  return (data as Deal[]).map((deal) => ({
    ...deal,
    company_name: companyMap.get(deal.company_id) || "Unknown",
  }));
}

export default async function DealsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const deals = await getDeals(profile);
  const canEdit = canManageSales(profile.role);

  const columns = [
    {
      key: "deal_number",
      header: "Deal Number",
      render: (row: Deal & {company_name: string}) => (
        <Link
          href={`/deals/${row.id}`}
          className="text-blue-600 hover:text-blue-800 font-medium"
        >
          {row.deal_number}
        </Link>
      ),
    },
    {
      key: "title",
      header: "Title",
    },
    {
      key: "deal_type",
      header: "Type",
      render: (row: Deal) => (
        <span
          className={`px-2 py-1 rounded text-sm capitalize ${
            row.deal_type === "purchase"
              ? "bg-blue-100 text-blue-800"
              : "bg-green-100 text-green-800"
          }`}
        >
          {row.deal_type}
        </span>
      ),
    },
    {
      key: "stage",
      header: "Stage",
      render: (row: Deal) => (
        <span className="px-2 py-1 bg-gray-100 rounded text-sm capitalize">
          {row.stage}
        </span>
      ),
    },
    {
      key: "company_name",
      header: "Company",
    },
    {
      key: "amount",
      header: "Amount",
      render: (row: Deal) => (
        <span>
          {row.amount && row.currency_code
            ? `${row.currency_code} ${row.amount.toLocaleString()}`
            : "N/A"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (row: Deal) => (
        <span className="text-sm text-gray-600">
          {new Date(row.created_at).toLocaleDateString()}
        </span>
      ),
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Deals</h1>
        {canEdit && (
          <Link
            href="/deals/new"
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            New Deal
          </Link>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <DataTable data={deals} columns={columns} />
      </div>
    </div>
  );
}
