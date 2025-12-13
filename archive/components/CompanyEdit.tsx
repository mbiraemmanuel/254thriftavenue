"use client";

import {useEffect, useState} from "react";
import {useRouter} from "next/navigation";
import CompanyForm from "./CompanyForm";

interface Company {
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
}

interface CompanyEditProps {
  companyId: string;
}

export default function CompanyEdit({companyId}: CompanyEditProps) {
  const router = useRouter();
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCompany();
  }, [companyId]);

  const fetchCompany = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/companies/${companyId}`);
      const result = await response.json();

      if (result.ok) {
        setCompany(result.data);
      } else {
        setError(result.error || "Failed to load company");
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading company...</div>;
  }

  if (error || !company) {
    return (
      <div className="text-red-600 py-4">
        Error: {error || "Company not found"}
        <div className="mt-4">
          <button
            onClick={() => router.back()}
            className="text-indigo-600 hover:underline"
          >
            ← Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6">Edit Company</h1>
      <CompanyForm
        companyId={companyId}
        initialData={{
          name: company.name,
          company_type: company.company_type,
          phone: company.phone || undefined,
          email: company.email || undefined,
          whatsapp: company.whatsapp || undefined,
          website: company.website || undefined,
          address: company.address || undefined,
          city: company.city || undefined,
          country: company.country || undefined,
          default_currency: company.default_currency || undefined,
          is_active: company.is_active,
        }}
      />
    </div>
  );
}

