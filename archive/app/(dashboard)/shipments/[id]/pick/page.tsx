"use client";

import {useState, useEffect} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import ScanInput from "@/components/ScanInput";

type Shipment = {
  id: string;
  shipment_number: string;
  direction: string;
  status: string;
};

type PickedBale = {
  bale_code: string;
  sku: string | null;
  timestamp: string;
};

export default function PickShipmentPage({params}: {params: {id: string}}) {
  const router = useRouter();
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [pickedBales, setPickedBales] = useState<PickedBale[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [baleCode, setBaleCode] = useState("");

  useEffect(() => {
    async function loadShipment() {
      try {
        const response = await fetch(`/api/shipments/${params.id}`);
        const result = await response.json();
        if (result.ok) {
          setShipment(result.data);
        }
        setLoading(false);
      } catch (err) {
        setError("Failed to load shipment");
        setLoading(false);
      }
    }

    loadShipment();
  }, [params.id]);

  const handleScan = async (barcode: string) => {
    setError(null);
    setSuccess(null);
    setBaleCode(barcode);
    await processBale(barcode);
  };

  const processBale = async (code: string) => {
    setProcessing(true);

    try {
      const response = await fetch(`/api/shipments/${params.id}/pick`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          bale_code: code,
        }),
      });

      const result = await response.json();

      if (!result.ok) {
        setError(result.error || "Failed to pick bale");
        setProcessing(false);
        return;
      }

      //Get bale info for display
      const scanRes = await fetch("/api/inventory/bales/scan", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({bale_code: code}),
      });

      const scanData = await scanRes.json();
      const skuName = scanData.ok && scanData.data.sku
        ? `${scanData.data.sku.sku_code} - ${scanData.data.sku.name}`
        : null;

      setPickedBales([
        {
          bale_code: code,
          sku: skuName,
          timestamp: new Date().toISOString(),
        },
        ...pickedBales,
      ]);

      setSuccess(`Bale ${code} picked successfully!`);
      setBaleCode("");
      setProcessing(false);

      //Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError("An unexpected error occurred");
      setProcessing(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (baleCode.trim()) {
      await processBale(baleCode.trim());
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!shipment) {
    return <div>Shipment not found</div>;
  }

  if (shipment.direction !== "outbound") {
    return (
      <div>
        <p>This page is only for outbound shipments.</p>
        <Link href={`/shipments/${params.id}`} className="text-blue-600">
          Back to Shipment
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <Link
          href={`/shipments/${params.id}`}
          className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
        >
          ← Back to Shipment
        </Link>
        <h1 className="text-3xl font-bold">Pick Outbound Shipment</h1>
        <p className="text-gray-600 mt-2">
          Shipment: {shipment.shipment_number}
        </p>
        <p className="text-sm text-gray-500 mt-1">
          Scan bale barcodes to add them to this shipment
        </p>
      </div>

      <ScanInput onScan={handleScan} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Pick Bale</h2>

          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-md">
              <p className="text-green-800">{success}</p>
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div>
              <label htmlFor="bale_code" className="block text-sm font-medium text-gray-700 mb-1">
                Bale Code (Scan or Enter)
              </label>
              <input
                type="text"
                id="bale_code"
                value={baleCode}
                onChange={(e) => setBaleCode(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="Scan barcode or enter manually"
                autoFocus
              />
            </div>

            <button
              type="submit"
              disabled={processing || !baleCode.trim()}
              className="w-full bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {processing ? "Processing..." : "Pick Bale"}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">
            Picked Bales ({pickedBales.length})
          </h2>
          {pickedBales.length === 0 ? (
            <p className="text-gray-500">No bales picked yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {pickedBales.map((bale, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-gray-50 rounded border border-gray-200"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-medium text-gray-900">
                        {bale.bale_code}
                      </div>
                      {bale.sku && (
                        <div className="text-sm text-gray-600">{bale.sku}</div>
                      )}
                    </div>
                    <div className="text-xs text-gray-400">
                      {new Date(bale.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

