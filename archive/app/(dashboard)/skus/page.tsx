import {getCurrentProfile} from "@/lib/auth";
import {addTestModeFilter, canManageSettings} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import DataTable from "@/components/DataTable";

type SKU = {
  id: string;
  sku_code: string;
  name: string;
  category: string;
  subcategory: string | null;
  grade_default: string | null;
  is_active: boolean;
};

async function getSKUs(
  profile: Awaited<ReturnType<typeof getCurrentProfile>>
): Promise<SKU[]> {
  const supabase = getSupabaseServerClient();
  let query = supabase.from("skus").select("*").order("sku_code", {ascending: true});
  query = addTestModeFilter(query, profile.test_mode_enabled);

  const {data, error} = await query;

  if (error || !data) {
    return [];
  }

  return data as SKU[];
}

export default async function SKUsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const skus = await getSKUs(profile);
  const canEdit = canManageSettings(profile.role);

  const columns = [
    {
      key: "sku_code",
      header: "SKU Code",
      render: (row: SKU) => (
        <Link
          href={`/skus/${row.id}`}
          className="text-blue-600 hover:text-blue-800 font-medium"
        >
          {row.sku_code}
        </Link>
      ),
    },
    {
      key: "name",
      header: "Name",
    },
    {
      key: "category",
      header: "Category",
      render: (row: SKU) => (
        <span className="px-2 py-1 bg-gray-100 rounded text-sm capitalize">
          {row.category.replace("_", " ")}
        </span>
      ),
    },
    {
      key: "subcategory",
      header: "Subcategory",
    },
    {
      key: "grade_default",
      header: "Default Grade",
      render: (row: SKU) => (
        <span className="text-sm">{row.grade_default || "N/A"}</span>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (row: SKU) => (
        <span
          className={`px-2 py-1 rounded text-sm ${
            row.is_active
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {row.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">SKUs</h1>
        {canEdit && (
          <Link
            href="/skus/new"
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            New SKU
          </Link>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <DataTable data={skus} columns={columns} />
      </div>
    </div>
  );
}

