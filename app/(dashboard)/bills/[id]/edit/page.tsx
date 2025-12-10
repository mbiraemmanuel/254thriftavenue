"use client";

import {useState, useEffect} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import type {BillStatus, CurrencyCode} from "@/lib/types";

type Bill = {
  id: string;
  bill_number: string;
  company_id: string | null;
  shipment_id: string | null;
  issue_date: string;
  due_date: string | null;
  amount: number;
  currency_code: CurrencyCode | null;
  status: BillStatus;
  notes: string | null;
};

type Company = {
  id: string;
  name: string;
};

type Shipment = {
  id: string;
  shipment_number: string;
};

export default function EditBillPage({params}: {params: {id: string}}) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [formData, setFormData] = useState<Partial<Bill>>({
    bill_number: "",
    company_id: null,
    shipment_id: null,
    issue_date: "",
    due_date: null,
    amount: 0,
    currency_code: "USD",
    status: "draft",
    notes: null,
  });

  useEffect(() => {
    async function loadData() {
      try {
        //Load bill
        const billRes = await fetch(`/api/bills/${params.id}`);
        const billData = await billRes.json();
        if (billData.ok) {
          setFormData(billData.data);
        }

        //Load companies
        const companiesRes = await fetch("/api/companies");
        const companiesData = await companiesRes.json();
        if (companiesData.ok) {
          setCompanies(companiesData.data);
        }

        //Load shipments
        const shipmentsRes = await fetch("/api/shipments");
        const shipmentsData = await shipmentsRes.json();
        if (shipmentsData.ok) {
          setShipments(shipmentsData.data);
        }

        setLoading(false);
      } catch (err) {
        setError("Failed to load data");
        setLoading(false);
      }
    }

    loadData();
  }, [params.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const response = await fetch(`/api/bills/${params.id}`, {
        method: "PATCH",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!result.ok) {
        setError(result.error || "Failed to update bill");
        setSaving(false);
        return;
      }

      router.push(`/bills/${params.id}`);
      router.refresh();
    } catch (err) {
      setError("An unexpected error occurred");
      setSaving(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const {name, type, value} = e.target;

    let newValue: any;
    if (type === "number") {
      newValue = value === "" ? 0 : parseFloat(value);
    } else if (
      (name === "company_id" ||
        name === "shipment_id" ||
        name === "due_date" ||
        name === "notes") &&
      value === ""
    ) {
      newValue = null;
    } else {
      newValue = value;
    }

    setFormData({
      ...formData,
      [name]: newValue,
    });
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <div className="mb-6">
        <Link
          href={`/bills/${params.id}`}
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Bill
        </Link>
        <h1 className="text-3xl font-bold">Edit Bill</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6">
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="bill_number" className="block text-sm font-medium text-gray-700 mb-1">
              Bill Number *
            </label>
            <input
              type="text"
              id="bill_number"
              name="bill_number"
              required
              value={formData.bill_number || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="company_id" className="block text-sm font-medium text-gray-700 mb-1">
              Company
            </label>
            <select
              id="company_id"
              name="company_id"
              value={formData.company_id || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select Company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="shipment_id" className="block text-sm font-medium text-gray-700 mb-1">
              Shipment
            </label>
            <select
              id="shipment_id"
              name="shipment_id"
              value={formData.shipment_id || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">No Shipment</option>
              {shipments.map((shipment) => (
                <option key={shipment.id} value={shipment.id}>
                  {shipment.shipment_number}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              id="status"
              name="status"
              value={formData.status || "draft"}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="draft">Draft</option>
              <option value="open">Open</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label htmlFor="issue_date" className="block text-sm font-medium text-gray-700 mb-1">
              Issue Date *
            </label>
            <input
              type="date"
              id="issue_date"
              name="issue_date"
              required
              value={formData.issue_date || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="due_date" className="block text-sm font-medium text-gray-700 mb-1">
              Due Date
            </label>
            <input
              type="date"
              id="due_date"
              name="due_date"
              value={formData.due_date || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-1">
              Amount *
            </label>
            <input
              type="number"
              id="amount"
              name="amount"
              step="0.01"
              required
              value={formData.amount || 0}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="currency_code" className="block text-sm font-medium text-gray-700 mb-1">
              Currency
            </label>
            <select
              id="currency_code"
              name="currency_code"
              value={formData.currency_code || "USD"}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="USD">USD</option>
              <option value="KES">KES</option>
              <option value="CNY">CNY</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              value={formData.notes || ""}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end space-x-4">
          <Link
            href={`/bills/${params.id}`}
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

