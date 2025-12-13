import {getCurrentProfile} from "@/lib/auth";
import {canManageSales} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import DataTable from "@/components/DataTable";

type Shipment = {
  id: string;
  shipment_number: string;
  direction: string;
  status: string;
  company_id: string;
  deal_id: string | null;
  planned_ship_date: string | null;
  arrival_date: string | null;
  created_at: string;
};

type Company = {
  id: string;
  name: string;
};

async function getShipments(profile: Awaited<ReturnType<typeof getCurrentProfile>>) {
  if (!profile) return [];

  const supabase = getSupabaseServerClient();
  const {data, error} = await supabase
    .from("shipments")
    .select("id, shipment_number, direction, status, company_id, deal_id, planned_ship_date, arrival_date, created_at")
    .eq("is_test", profile.test_mode_enabled)
    .order("created_at", {ascending: false})
    .limit(50);

  if (error || !data) {
    return [];
  }

  //Get company names
  const companyIds = [...new Set(data.map((s) => s.company_id).filter(Boolean))];
  const {data: companies} = await supabase
    .from("companies")
    .select("id, name")
    .in("id", companyIds);

  const companyMap = new Map((companies || []).map((c) => [c.id, c.name]));

  return (data as Shipment[]).map((shipment) => ({
    ...shipment,
    company_name: companyMap.get(shipment.company_id) || "Unknown",
  }));
}

export default async function ShipmentsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const shipments = await getShipments(profile);
  const canEdit = canManageSales(profile.role);

  const columns = [
    {
      key: "shipment_number",
      header: "Shipment Number",
      render: (row: Shipment & {company_name: string}) => (
        <Link
          href={`/shipments/${row.id}`}
          className="text-blue-600 hover:text-blue-800 font-medium"
        >
          {row.shipment_number}
        </Link>
      ),
    },
    {
      key: "direction",
      header: "Direction",
      render: (row: Shipment) => (
        <span
          className={`px-2 py-1 rounded text-sm capitalize ${
            row.direction === "inbound"
              ? "bg-blue-100 text-blue-800"
              : "bg-green-100 text-green-800"
          }`}
        >
          {row.direction}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row: Shipment) => {
        const statusColors: Record<string, string> = {
          planned: "bg-gray-100 text-gray-800",
          in_transit: "bg-yellow-100 text-yellow-800",
          delivered: "bg-green-100 text-green-800",
          cancelled: "bg-red-100 text-red-800",
        };
        return (
          <span
            className={`px-2 py-1 rounded text-sm capitalize ${
              statusColors[row.status] || "bg-gray-100 text-gray-800"
            }`}
          >
            {row.status.replace("_", " ")}
          </span>
        );
      },
    },
    {
      key: "company_name",
      header: "Company",
    },
    {
      key: "planned_ship_date",
      header: "Planned Date",
      render: (row: Shipment) => (
        <span className="text-sm text-gray-600">
          {row.planned_ship_date
            ? new Date(row.planned_ship_date).toLocaleDateString()
            : "N/A"}
        </span>
      ),
    },
    {
      key: "arrival_date",
      header: "Arrival Date",
      render: (row: Shipment) => (
        <span className="text-sm text-gray-600">
          {row.arrival_date
            ? new Date(row.arrival_date).toLocaleDateString()
            : "N/A"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      render: (row: Shipment) => (
        <span className="text-sm text-gray-600">
          {new Date(row.created_at).toLocaleDateString()}
        </span>
      ),
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Shipments</h1>
        {canEdit && (
          <div className="flex space-x-2">
            <Link
              href="/shipments/receive"
              className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
            >
              Receive Inbound
            </Link>
            <Link
              href="/shipments/new"
              className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
            >
              New Shipment
            </Link>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <DataTable data={shipments} columns={columns} />
      </div>
    </div>
  );
}

