import {getCurrentProfile} from "@/lib/auth";
import {canViewFinancials, canManageSettings} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import {notFound} from "next/navigation";

type Bill = {
  id: string;
  bill_number: string;
  company_id: string | null;
  shipment_id: string | null;
  issue_date: string;
  due_date: string | null;
  amount: number;
  currency_code: string | null;
  fx_rate_id: string | null;
  amount_reporting_currency: number | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type Company = {
  id: string;
  name: string;
};

type Shipment = {
  id: string;
  shipment_number: string;
};

async function getBill(
  id: string,
  profile: Awaited<ReturnType<typeof getCurrentProfile>>
) {
  if (!profile) return null;

  const supabase = getSupabaseServerClient();

  //Get bill
  const {data: bill} = await supabase
    .from("bills")
    .select("*")
    .eq("id", id)
    .eq("is_test", profile.test_mode_enabled)
    .single();

  if (!bill) return null;

  //Get company if exists
  let company = null;
  if ((bill as Bill).company_id) {
    const {data: companyData} = await supabase
      .from("companies")
      .select("id, name")
      .eq("id", (bill as Bill).company_id)
      .single();
    company = companyData;
  }

  //Get shipment if exists
  let shipment = null;
  if ((bill as Bill).shipment_id) {
    const {data: shipmentData} = await supabase
      .from("shipments")
      .select("id, shipment_number")
      .eq("id", (bill as Bill).shipment_id)
      .single();
    shipment = shipmentData;
  }

  return {
    bill: bill as Bill,
    company: company as Company | null,
    shipment: shipment as Shipment | null,
  };
}

export default async function BillDetailPage({
  params,
}: {
  params: {id: string};
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const canView = canViewFinancials(profile.role);
  if (!canView) {
    return <div>You don't have permission to view bills.</div>;
  }

  const data = await getBill(params.id, profile);
  if (!data) {
    notFound();
  }

  const {bill, company, shipment} = data;
  const canEdit = canManageSettings(profile.role) || profile.role === "accountant";

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/bills"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Bills
        </Link>
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">{bill.bill_number}</h1>
            {company && <p className="text-gray-600 mt-1">{company.name}</p>}
          </div>
          {canEdit && (
            <Link
              href={`/bills/${bill.id}/edit`}
              className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
            >
              Edit
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4">Bill Information</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Status</dt>
              <dd className="mt-1">
                <span
                  className={`px-2 py-1 rounded text-sm capitalize ${
                    bill.status === "paid"
                      ? "bg-green-100 text-green-800"
                      : bill.status === "cancelled"
                      ? "bg-red-100 text-red-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  {bill.status}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Amount</dt>
              <dd className="mt-1 text-sm text-gray-900 font-semibold">
                {bill.currency_code || ""} {bill.amount.toLocaleString()}
              </dd>
            </div>
            {bill.amount_reporting_currency && (
              <div>
                <dt className="text-sm font-medium text-gray-500">
                  Amount (Reporting Currency)
                </dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {bill.amount_reporting_currency.toLocaleString()}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4">Dates</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Issue Date</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {new Date(bill.issue_date).toLocaleDateString()}
              </dd>
            </div>
            {bill.due_date && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Due Date</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {new Date(bill.due_date).toLocaleDateString()}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4">Related</h2>
          <dl className="space-y-3">
            {company && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Company</dt>
                <dd className="mt-1">
                  <Link
                    href={`/companies/${company.id}`}
                    className="text-blue-600 hover:text-blue-800 text-sm"
                  >
                    {company.name}
                  </Link>
                </dd>
              </div>
            )}
            {shipment && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Shipment</dt>
                <dd className="mt-1">
                  <Link
                    href={`/shipments/${shipment.id}`}
                    className="text-blue-600 hover:text-blue-800 text-sm"
                  >
                    {shipment.shipment_number}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      {bill.notes && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-2">Notes</h2>
          <p className="text-gray-700 whitespace-pre-wrap">{bill.notes}</p>
        </div>
      )}
    </div>
  );
}

