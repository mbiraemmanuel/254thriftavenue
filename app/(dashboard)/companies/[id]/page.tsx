import {getCurrentProfile} from "@/lib/auth";
import {isManagerOrAdmin} from "@/lib/rbac";
import {getSupabaseServerClient} from "@/lib/supabaseServer";
import Link from "next/link";
import {notFound} from "next/navigation";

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
  created_at: string;
  updated_at: string;
};

async function getCompany(
  id: string,
  profile: Awaited<ReturnType<typeof getCurrentProfile>>
): Promise<Company | null> {
  if (!profile) return null;

  const supabase = getSupabaseServerClient();
  const {data, error} = await supabase
    .from("companies")
    .select("*")
    .eq("id", id)
    .eq("is_test", profile.test_mode_enabled)
    .single();

  if (error || !data) {
    return null;
  }

  return data as Company;
}

export default async function CompanyDetailPage({
  params,
}: {
  params: {id: string};
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return <div>Loading...</div>;
  }

  const company = await getCompany(params.id, profile);
  if (!company) {
    notFound();
  }

  const canEdit = isManagerOrAdmin(profile.role);

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/companies"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Companies
        </Link>
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">{company.name}</h1>
          {canEdit && (
            <Link
              href={`/companies/${company.id}/edit`}
              className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
            >
              Edit
            </Link>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h2 className="text-lg font-semibold mb-4">Company Information</h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-sm font-medium text-gray-500">Company Type</dt>
                <dd className="mt-1 text-sm text-gray-900 capitalize">
                  {company.company_type}
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Status</dt>
                <dd className="mt-1">
                  <span
                    className={`px-2 py-1 rounded text-sm ${
                      company.is_active
                        ? "bg-green-100 text-green-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {company.is_active ? "Active" : "Inactive"}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Default Currency</dt>
                <dd className="mt-1 text-sm text-gray-900">{company.default_currency || "N/A"}</dd>
              </div>
            </dl>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-4">Contact Information</h2>
            <dl className="space-y-3">
              {company.phone && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Phone</dt>
                  <dd className="mt-1 text-sm text-gray-900">{company.phone}</dd>
                </div>
              )}
              {company.email && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Email</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    <a
                      href={`mailto:${company.email}`}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      {company.email}
                    </a>
                  </dd>
                </div>
              )}
              {company.whatsapp && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">WhatsApp</dt>
                  <dd className="mt-1 text-sm text-gray-900">{company.whatsapp}</dd>
                </div>
              )}
              {company.website && (
                <div>
                  <dt className="text-sm font-medium text-gray-500">Website</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    <a
                      href={company.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:text-blue-800"
                    >
                      {company.website}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {(company.address || company.city || company.country) && (
            <div className="md:col-span-2">
              <h2 className="text-lg font-semibold mb-4">Address</h2>
              <div className="text-sm text-gray-900">
                {company.address && <p>{company.address}</p>}
                {(company.city || company.country) && (
                  <p>
                    {company.city}
                    {company.city && company.country && ", "}
                    {company.country}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
