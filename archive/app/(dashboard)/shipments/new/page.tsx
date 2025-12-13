"use client";

import {useState, useEffect} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import type {ShipmentDirection} from "@/lib/types";

type Company = {
  id: string;
  name: string;
};

type Deal = {
  id: string;
  deal_number: string;
  title: string;
  deal_type: string;
};

type Warehouse = {
  id: string;
  name: string;
};

export default function NewShipmentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [formData, setFormData] = useState({
    shipment_number: "",
    deal_id: "",
    company_id: "",
    warehouse_id: "",
    direction: "inbound" as ShipmentDirection,
    status: "planned",
    planned_ship_date: "",
    actual_ship_date: "",
    arrival_date: "",
    reference_code: "",
    notes: "",
  });

  useEffect(() => {
    async function loadData() {
      try {
        //Load companies
        const companiesRes = await fetch("/api/companies");
        const companiesData = await companiesRes.json();
        if (companiesData.ok) {
          setCompanies(companiesData.data);
        }

        //Load deals
        const dealsRes = await fetch("/api/deals");
        const dealsData = await dealsRes.json();
        if (dealsData.ok) {
          setDeals(dealsData.data);
        }

        //Load warehouses (using direct Supabase query pattern - would need API route)
        //For now, we'll skip warehouses or make it optional

        setLoading(false);
      } catch (err) {
        setError("Failed to load data");
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const response = await fetch("/api/shipments", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          ...formData,
          deal_id: formData.deal_id || null,
          warehouse_id: formData.warehouse_id || null,
          planned_ship_date: formData.planned_ship_date || null,
          actual_ship_date: formData.actual_ship_date || null,
          arrival_date: formData.arrival_date || null,
        }),
      });

      const result = await response.json();

      if (!result.ok) {
        setError(result.error || "Failed to create shipment");
        setSaving(false);
        return;
      }

      router.push(`/shipments/${result.data.id}`);
      router.refresh();
    } catch (err) {
      setError("An unexpected error occurred");
      setSaving(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  //Filter deals based on direction
  const filteredDeals = deals.filter((deal) => {
    if (!formData.direction) return true;
    if (formData.direction === "inbound") {
      return deal.deal_type === "purchase";
    }
    return deal.deal_type === "sale";
  });

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/shipments"
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Shipments
        </Link>
        <h1 className="text-3xl font-bold">New Shipment</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6">
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="shipment_number" className="block text-sm font-medium text-gray-700 mb-1">
              Shipment Number *
            </label>
            <input
              type="text"
              id="shipment_number"
              name="shipment_number"
              required
              value={formData.shipment_number}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="direction" className="block text-sm font-medium text-gray-700 mb-1">
              Direction *
            </label>
            <select
              id="direction"
              name="direction"
              required
              value={formData.direction}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="inbound">Inbound</option>
              <option value="outbound">Outbound</option>
            </select>
          </div>

          <div>
            <label htmlFor="company_id" className="block text-sm font-medium text-gray-700 mb-1">
              Company *
            </label>
            <select
              id="company_id"
              name="company_id"
              required
              value={formData.company_id}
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
            <label htmlFor="deal_id" className="block text-sm font-medium text-gray-700 mb-1">
              Deal (Optional)
            </label>
            <select
              id="deal_id"
              name="deal_id"
              value={formData.deal_id}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">No Deal</option>
              {filteredDeals.map((deal) => (
                <option key={deal.id} value={deal.id}>
                  {deal.deal_number} - {deal.title}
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
              value={formData.status}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="planned">Planned</option>
              <option value="in_transit">In Transit</option>
              <option value="delivered">Delivered</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label htmlFor="reference_code" className="block text-sm font-medium text-gray-700 mb-1">
              Reference Code (e.g. Container Number)
            </label>
            <input
              type="text"
              id="reference_code"
              name="reference_code"
              value={formData.reference_code}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="planned_ship_date" className="block text-sm font-medium text-gray-700 mb-1">
              Planned Ship Date
            </label>
            <input
              type="date"
              id="planned_ship_date"
              name="planned_ship_date"
              value={formData.planned_ship_date}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="actual_ship_date" className="block text-sm font-medium text-gray-700 mb-1">
              Actual Ship Date
            </label>
            <input
              type="date"
              id="actual_ship_date"
              name="actual_ship_date"
              value={formData.actual_ship_date}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="arrival_date" className="block text-sm font-medium text-gray-700 mb-1">
              Arrival Date
            </label>
            <input
              type="date"
              id="arrival_date"
              name="arrival_date"
              value={formData.arrival_date}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={3}
              value={formData.notes}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end space-x-4">
          <Link
            href="/shipments"
            className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Creating..." : "Create Shipment"}
          </button>
        </div>
      </form>
    </div>
  );
}

