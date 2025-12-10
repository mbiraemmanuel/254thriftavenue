import {getCurrentProfile} from "@/lib/auth";
import {canViewFinancials, canManageSettings} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import DataTable from "@/components/DataTable";

type Bill = {
  id: string;
  bill_number: string;
  company_id: string | null;
  shipment_id: string | null;
  issue_date: string;
  due_date: string | null;
  amount: number;
  currency_code: string | null;
  status: string;
};

type Company = {
  id: string;
  name: string;
};

async function getBills(profile: Awaited<ReturnType<typeof getCurrentProfile>>) {
  if (!profile) return [];

  const supabase = getSupabaseServerClient();
  const {data, error} = await supabase
    .from("bills")
    .select("id, bill_number, company_id, shipment_id, issue_date, due_date, amount, currency_code, status")
    .eq("is_test", profile.test_mode_enabled)
    .order("issue_date", {ascending: false})
    .limit(50);

  if (error || !data) {
    return [];
  }

  //Get company names
  const companyIds = [...new Set(
    (data as Bill[])
      .map((b) => b.company_id)
      .filter(Boolean) as string[]
  )];
  const {data: companies} = companyIds.length > 0
    ? await supabase
        .from("companies")
        .select("id, name")
        .in("id", companyIds)
    : {data: []};

  const companyMap = new Map((companies || []).map((c) => [c.id, c.name]));

  return (data as Bill[]).map((bill) => ({
    ...bill,
    company_name: bill.company_id ? companyMap.get(bill.company_id) || "Unknown" : null,
  }));
}

export default async function BillsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const bills = await getBills(profile);
  const canEdit = canManageSettings(profile.role) || profile.role === "accountant";
  const canView = canViewFinancials(profile.role);

  if (!canView) {
    return <div>You don't have permission to view bills.</div>;
  }

  const columns = [
    {
      key: "bill_number",
      header: "Bill Number",
      render: (row: Bill & {company_name: string | null}) => (
        <Link
          href={`/bills/${row.id}`}
          className="text-blue-600 hover:text-blue-800 font-medium"
        >
          {row.bill_number}
        </Link>
      ),
    },
    {
      key: "company_name",
      header: "Company",
      render: (row: Bill & {company_name: string | null}) => (
        <span>{row.company_name || "N/A"}</span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (row: Bill) => (
        <span>
          {row.currency_code || ""} {row.amount.toLocaleString()}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row: Bill) => {
        const statusColors: Record<string, string> = {
          draft: "bg-gray-100 text-gray-800",
          open: "bg-yellow-100 text-yellow-800",
          partial: "bg-blue-100 text-blue-800",
          paid: "bg-green-100 text-green-800",
          cancelled: "bg-red-100 text-red-800",
        };
        return (
          <span
            className={`px-2 py-1 rounded text-sm capitalize ${
              statusColors[row.status] || "bg-gray-100 text-gray-800"
            }`}
          >
            {row.status}
          </span>
        );
      },
    },
    {
      key: "issue_date",
      header: "Issue Date",
      render: (row: Bill) => (
        <span className="text-sm text-gray-600">
          {new Date(row.issue_date).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "due_date",
      header: "Due Date",
      render: (row: Bill) => (
        <span className="text-sm text-gray-600">
          {row.due_date ? new Date(row.due_date).toLocaleDateString() : "N/A"}
        </span>
      ),
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Bills</h1>
        {canEdit && (
          <Link
            href="/bills/new"
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            New Bill
          </Link>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <DataTable data={bills} columns={columns} />
      </div>
    </div>
  );
}

