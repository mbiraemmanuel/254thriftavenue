"use client";

import {useEffect, useState} from "react";
import DataTable from "./DataTable";
import Link from "next/link";

interface Deal {
  id: string;
  deal_number: string;
  title: string;
  deal_type: string;
  stage: string;
  companies: {
    id: string;
    name: string;
    company_type: string;
  };
  amount: number | null;
  currency_code: string | null;
  expected_close_date: string | null;
  close_date: string | null;
}

export default function DealsList() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    deal_type: "",
    stage: "",
  });

  useEffect(() => {
    fetchDeals();
  }, [filters]);

  const fetchDeals = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.deal_type) params.append("deal_type", filters.deal_type);
      if (filters.stage) params.append("stage", filters.stage);

      const response = await fetch(`/api/deals?${params.toString()}`);
      const result = await response.json();

      if (result.ok) {
        setDeals(result.data);
      } else {
        setError(result.error || "Failed to load deals");
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading deals...</div>;
  }

  if (error) {
    return <div className="text-red-600 py-4">Error: {error}</div>;
  }

  const columns = [
    {
      key: "deal_number",
      header: "Deal #",
      render: (row: Deal) => (
        <Link href={`/deals/${row.id}`} className="text-indigo-600 hover:underline font-medium">
          {row.deal_number}
        </Link>
      ),
    },
    {
      key: "title",
      header: "Title",
      render: (row: Deal) => (
        <Link href={`/deals/${row.id}`} className="text-gray-900 hover:text-indigo-600">
          {row.title}
        </Link>
      ),
    },
    {
      key: "deal_type",
      header: "Type",
      render: (row: Deal) => (
        <span
          className={`px-2 py-1 rounded text-sm ${
            row.deal_type === "purchase" ? "bg-blue-100 text-blue-800" : "bg-green-100 text-green-800"
          }`}
        >
          {row.deal_type === "purchase" ? "Purchase" : "Sale"}
        </span>
      ),
    },
    {
      key: "companies",
      header: "Company",
      render: (row: Deal) => row.companies?.name || "—",
    },
    {
      key: "stage",
      header: "Stage",
      render: (row: Deal) => (
        <span className="px-2 py-1 bg-gray-100 rounded text-sm capitalize">{row.stage}</span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      render: (row: Deal) =>
        row.amount && row.currency_code
          ? `${row.currency_code} ${row.amount.toLocaleString()}`
          : "—",
    },
    {
      key: "expected_close_date",
      header: "Expected Close",
      render: (row: Deal) =>
        row.expected_close_date ? new Date(row.expected_close_date).toLocaleDateString() : "—",
    },
  ];

  return (
    <div>
      <div className="mb-4 flex space-x-4">
        <select
          value={filters.deal_type}
          onChange={(e) => setFilters({...filters, deal_type: e.target.value})}
          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
        >
          <option value="">All Types</option>
          <option value="purchase">Purchase</option>
          <option value="sale">Sale</option>
        </select>
        <select
          value={filters.stage}
          onChange={(e) => setFilters({...filters, stage: e.target.value})}
          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
        >
          <option value="">All Stages</option>
          <option value="lead">Lead</option>
          <option value="qualified">Qualified</option>
          <option value="proposal">Proposal</option>
          <option value="negotiation">Negotiation</option>
          <option value="won">Won</option>
          <option value="lost">Lost</option>
        </select>
      </div>
      <DataTable data={deals} columns={columns} />
    </div>
  );
}

