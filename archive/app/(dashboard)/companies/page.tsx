import {getCurrentProfile} from "@/lib/auth";
import {isManagerOrAdmin} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import DataTable from "@/components/DataTable";

type Company = {
  id: string;
  name: string;
  company_type: string;
  phone: string | null;
  email: string | null;
  country: string | null;
  is_active: boolean;
};

async function getCompanies(profile: Awaited<ReturnType<typeof getCurrentProfile>>): Promise<Company[]> {
  if (!profile) return [];

  const supabase = getSupabaseServerClient();
  const {data, error} = await supabase
    .from("companies")
    .select("*")
    .eq("is_test", profile.test_mode_enabled)
    .eq("is_active", true)
    .order("name", {ascending: true});

  if (error || !data) {
    return [];
  }

  return data as Company[];
}

export default async function CompaniesPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const companies = await getCompanies(profile);
  const canEdit = isManagerOrAdmin(profile.role);

  const columns = [
    {
      key: "name",
      header: "Company Name",
      render: (row: Company) => (
        <Link
          href={`/companies/${row.id}`}
          className="text-blue-600 hover:text-blue-800 font-medium"
        >
          {row.name}
        </Link>
      ),
    },
    {
      key: "company_type",
      header: "Type",
      render: (row: Company) => (
        <span className="px-2 py-1 bg-gray-100 rounded text-sm capitalize">
          {row.company_type}
        </span>
      ),
    },
    {
      key: "country",
      header: "Country",
    },
    {
      key: "phone",
      header: "Phone",
    },
    {
      key: "email",
      header: "Email",
    },
    {
      key: "is_active",
      header: "Status",
      render: (row: Company) => (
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
        <h1 className="text-3xl font-bold">Companies</h1>
        {canEdit && (
          <Link
            href="/companies/new"
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            New Company
          </Link>
        )}
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <DataTable data={companies} columns={columns} />
      </div>
    </div>
  );
}
