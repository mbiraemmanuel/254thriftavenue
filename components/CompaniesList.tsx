"use client";

import {useEffect, useState} from "react";
import DataTable from "./DataTable";
import Link from "next/link";

interface Company {
  id: string;
  name: string;
  company_type: string;
  phone: string | null;
  email: string | null;
  country: string | null;
  is_active: boolean;
}

export default function CompaniesList() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/companies");
      const result = await response.json();

      if (result.ok) {
        setCompanies(result.data);
      } else {
        setError(result.error || "Failed to load companies");
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading companies...</div>;
  }

  if (error) {
    return <div className="text-red-600 py-4">Error: {error}</div>;
  }

  const columns = [
    {
      key: "name",
      header: "Name",
      render: (row: Company) => (
        <Link href={`/companies/${row.id}`} className="text-indigo-600 hover:underline">
          {row.name}
        </Link>
      ),
    },
    {
      key: "company_type",
      header: "Type",
      render: (row: Company) => (
        <span className="px-2 py-1 bg-gray-100 rounded text-sm">{row.company_type}</span>
      ),
    },
    {key: "phone", header: "Phone"},
    {key: "email", header: "Email"},
    {key: "country", header: "Country"},
    {
      key: "is_active",
      header: "Status",
      render: (row: Company) => (
        <span
          className={`px-2 py-1 rounded text-sm ${
            row.is_active ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
          }`}
        >
          {row.is_active ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];

  return <DataTable data={companies} columns={columns} />;
}

