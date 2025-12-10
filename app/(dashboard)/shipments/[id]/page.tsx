import {getCurrentProfile} from "@/lib/auth";
import {canManageSales} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import {notFound} from "next/navigation";
import CompleteShipmentButton from "./CompleteShipmentButton";

type Shipment = {
  id: string;
  shipment_number: string;
  deal_id: string | null;
  company_id: string;
  warehouse_id: string | null;
  direction: string;
  status: string;
  planned_ship_date: string | null;
  actual_ship_date: string | null;
  arrival_date: string | null;
  reference_code: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type ShipmentLine = {
  id: string;
  shipment_id: string;
  deal_line_id: string | null;
  sku_id: string;
  bale_id: string | null;
  quantity: number;
};

type Company = {
  id: string;
  name: string;
  company_type: string;
};

type Deal = {
  id: string;
  deal_number: string;
  title: string;
  deal_type: string;
};

type SKU = {
  id: string;
  sku_code: string;
  name: string;
};

type Bale = {
  id: string;
  bale_code: string;
  status: string;
};

async function getShipment(
  id: string,
  profile: Awaited<ReturnType<typeof getCurrentProfile>>
) {
  if (!profile) return null;

  const supabase = getSupabaseServerClient();

  //Get shipment
  const {data: shipment} = await supabase
    .from("shipments")
    .select("*")
    .eq("id", id)
    .eq("is_test", profile.test_mode_enabled)
    .single();

  if (!shipment) return null;

  //Get shipment lines with related data
  const {data: shipmentLines} = await supabase
    .from("shipment_lines")
    .select("*")
    .eq("shipment_id", id)
    .eq("is_test", profile.test_mode_enabled);

  //Get company
  const {data: company} = await supabase
    .from("companies")
    .select("id, name, company_type")
    .eq("id", (shipment as Shipment).company_id)
    .single();

  //Get deal if exists
  let deal = null;
  if ((shipment as Shipment).deal_id) {
    const {data: dealData} = await supabase
      .from("deals")
      .select("id, deal_number, title, deal_type")
      .eq("id", (shipment as Shipment).deal_id)
      .single();
    deal = dealData;
  }

  //Get SKU and bale info for lines
  const skuIds = [...new Set((shipmentLines || []).map((l) => l.sku_id))];
  const baleIds = [...new Set(
    (shipmentLines || [])
      .map((l) => l.bale_id)
      .filter(Boolean) as string[]
  )];

  const {data: skus} = await supabase
    .from("skus")
    .select("id, sku_code, name")
    .in("id", skuIds);

  const {data: bales} = baleIds.length > 0
    ? await supabase
        .from("bales")
        .select("id, bale_code, status")
        .in("id", baleIds)
    : {data: []};

  const skuMap = new Map((skus || []).map((s) => [s.id, s]));
  const baleMap = new Map((bales || []).map((b) => [b.id, b]));

  return {
    shipment: shipment as Shipment,
    shipmentLines: (shipmentLines || []).map((line) => ({
      ...line,
      sku: skuMap.get(line.sku_id),
      bale: line.bale_id ? baleMap.get(line.bale_id) : null,
    })),
    company: company as Company,
    deal: deal as Deal | null,
  };
}

export default async function ShipmentDetailPage({
  params,
}: {
  params: {id: string};
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const data = await getShipment(params.id, profile);
  if (!data) {
    notFound();
  }

  const {shipment, shipmentLines, company, deal} = data;
  const canEdit = canManageSales(profile.role);
  const isInbound = shipment.direction === "inbound";
  const canReceive = isInbound && shipment.status !== "delivered" && canEdit;
  const canPick = !isInbound && shipment.status !== "delivered" && canEdit;
  const canComplete = shipment.status !== "delivered" && shipment.status !== "cancelled" && canEdit;

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/shipments"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Shipments
        </Link>
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold">{shipment.shipment_number}</h1>
            <p className="text-gray-600 mt-1">{company.name}</p>
          </div>
          {canEdit && (
            <div className="flex space-x-2">
              {canReceive && (
                <Link
                  href={`/shipments/${shipment.id}/receive`}
                  className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                >
                  Receive Bales
                </Link>
              )}
              {canPick && (
                <Link
                  href={`/shipments/${shipment.id}/pick`}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                  Pick Bales
                </Link>
              )}
              {canComplete && (
                <CompleteShipmentButton shipmentId={shipment.id} />
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4">Shipment Information</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Direction</dt>
              <dd className="mt-1">
                <span
                  className={`px-2 py-1 rounded text-sm capitalize ${
                    shipment.direction === "inbound"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-green-100 text-green-800"
                  }`}
                >
                  {shipment.direction}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Status</dt>
              <dd className="mt-1">
                <span className="px-2 py-1 bg-gray-100 rounded text-sm capitalize">
                  {shipment.status.replace("_", " ")}
                </span>
              </dd>
            </div>
            {deal && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Deal</dt>
                <dd className="mt-1">
                  <Link
                    href={`/deals/${deal.id}`}
                    className="text-blue-600 hover:text-blue-800"
                  >
                    {deal.deal_number} - {deal.title}
                  </Link>
                </dd>
              </div>
            )}
            {shipment.reference_code && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Reference Code</dt>
                <dd className="mt-1 text-sm text-gray-900">{shipment.reference_code}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4">Dates</h2>
          <dl className="space-y-3">
            {shipment.planned_ship_date && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Planned Ship Date</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {new Date(shipment.planned_ship_date).toLocaleDateString()}
                </dd>
              </div>
            )}
            {shipment.actual_ship_date && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Actual Ship Date</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {new Date(shipment.actual_ship_date).toLocaleDateString()}
                </dd>
              </div>
            )}
            {shipment.arrival_date && (
              <div>
                <dt className="text-sm font-medium text-gray-500">Arrival Date</dt>
                <dd className="mt-1 text-sm text-gray-900">
                  {new Date(shipment.arrival_date).toLocaleDateString()}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4">Company</h2>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm font-medium text-gray-500">Name</dt>
              <dd className="mt-1 text-sm text-gray-900">{company.name}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Type</dt>
              <dd className="mt-1 text-sm text-gray-900 capitalize">
                {company.company_type}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {shipment.notes && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-lg font-semibold mb-2">Notes</h2>
          <p className="text-gray-700 whitespace-pre-wrap">{shipment.notes}</p>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-semibold mb-4">Shipment Lines</h2>
        {shipmentLines.length === 0 ? (
          <p className="text-gray-500">No items in this shipment yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    SKU
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Bale Code
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Quantity
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {shipmentLines.map((line) => (
                  <tr key={line.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {line.sku ? (
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {line.sku.sku_code}
                          </div>
                          <div className="text-sm text-gray-500">{line.sku.name}</div>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">N/A</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {line.bale ? (
                        <Link
                          href={`/inventory/bales/${line.bale.id}`}
                          className="text-blue-600 hover:text-blue-800 text-sm"
                        >
                          {line.bale.bale_code}
                        </Link>
                      ) : (
                        <span className="text-sm text-gray-500">Not assigned</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {line.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

