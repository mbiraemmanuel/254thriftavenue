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

type SKU = {
  id: string;
  sku_code: string;
  name: string;
};

type ReceivedBale = {
  bale_code: string;
  sku: SKU | null;
  grade: string | null;
  weight: number | null;
  timestamp: string;
};

export default function ReceiveShipmentPage({params}: {params: {id: string}}) {
  const router = useRouter();
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [receivedBales, setReceivedBales] = useState<ReceivedBale[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [currentBale, setCurrentBale] = useState({
    bale_code: "",
    sku_id: "",
    grade: "",
    bale_weight_kg: "",
  });

  useEffect(() => {
    async function loadData() {
      try {
        //Load shipment
        const shipmentRes = await fetch(`/api/shipments/${params.id}`);
        const shipmentData = await shipmentRes.json();
        if (shipmentData.ok) {
          setShipment(shipmentData.data);
        }

        //Load SKUs
        const skusRes = await fetch("/api/skus");
        const skusData = await skusRes.json();
        if (skusData.ok) {
          setSkus(skusData.data);
        }

        setLoading(false);
      } catch (err) {
        setError("Failed to load data");
        setLoading(false);
      }
    }

    loadData();
  }, [params.id]);

  const handleScan = async (barcode: string) => {
    setError(null);
    setSuccess(null);
    setCurrentBale({...currentBale, bale_code: barcode});

    //Try to scan bale first to see if it exists
    try {
      const scanRes = await fetch("/api/inventory/bales/scan", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({bale_code: barcode}),
      });

      const scanData = await scanRes.json();
      if (scanData.ok) {
        setError("Bale already exists in system");
        return;
      }
    } catch (err) {
      //Bale doesn't exist, which is expected for new bales
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setProcessing(true);

    if (!currentBale.bale_code || !currentBale.sku_id) {
      setError("Bale code and SKU are required");
      setProcessing(false);
      return;
    }

    try {
      const response = await fetch(`/api/shipments/${params.id}/receive`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          bale_code: currentBale.bale_code,
          sku_id: currentBale.sku_id,
          grade: currentBale.grade || null,
          bale_weight_kg: currentBale.bale_weight_kg ? parseFloat(currentBale.bale_weight_kg) : null,
        }),
      });

      const result = await response.json();

      if (!result.ok) {
        setError(result.error || "Failed to receive bale");
        setProcessing(false);
        return;
      }

      //Add to received list
      const sku = skus.find((s) => s.id === currentBale.sku_id);
      setReceivedBales([
        {
          bale_code: currentBale.bale_code,
          sku: sku || null,
          grade: currentBale.grade || null,
          weight: currentBale.bale_weight_kg ? parseFloat(currentBale.bale_weight_kg) : null,
          timestamp: new Date().toISOString(),
        },
        ...receivedBales,
      ]);

      setSuccess(`Bale ${currentBale.bale_code} received successfully!`);
      setCurrentBale({
        bale_code: "",
        sku_id: "",
        grade: "",
        bale_weight_kg: "",
      });
      setProcessing(false);

      //Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError("An unexpected error occurred");
      setProcessing(false);
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!shipment) {
    return <div>Shipment not found</div>;
  }

  if (shipment.direction !== "inbound") {
    return (
      <div>
        <p>This page is only for inbound shipments.</p>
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
        <h1 className="text-3xl font-bold">Receive Inbound Shipment</h1>
        <p className="text-gray-600 mt-2">
          Shipment: {shipment.shipment_number}
        </p>
      </div>

      <ScanInput onScan={handleScan} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Receive Bale</h2>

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

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="bale_code" className="block text-sm font-medium text-gray-700 mb-1">
                Bale Code (Scan)
              </label>
              <input
                type="text"
                id="bale_code"
                value={currentBale.bale_code}
                onChange={(e) =>
                  setCurrentBale({...currentBale, bale_code: e.target.value})
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="sku_id" className="block text-sm font-medium text-gray-700 mb-1">
                SKU *
              </label>
              <select
                id="sku_id"
                value={currentBale.sku_id}
                onChange={(e) =>
                  setCurrentBale({...currentBale, sku_id: e.target.value})
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              >
                <option value="">Select SKU</option>
                {skus.map((sku) => (
                  <option key={sku.id} value={sku.id}>
                    {sku.sku_code} - {sku.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="grade" className="block text-sm font-medium text-gray-700 mb-1">
                Grade
              </label>
              <select
                id="grade"
                value={currentBale.grade}
                onChange={(e) =>
                  setCurrentBale({...currentBale, grade: e.target.value})
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select Grade</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
                <option value="extra_premium">Extra Premium</option>
                <option value="super_premium">Super Premium</option>
                <option value="grade_one">Grade One</option>
                <option value="grade_b">Grade B</option>
                <option value="creme">Creme</option>
                <option value="mixed">Mixed</option>
                <option value="new">New</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="bale_weight_kg"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Weight (kg)
              </label>
              <input
                type="number"
                id="bale_weight_kg"
                step="0.01"
                value={currentBale.bale_weight_kg}
                onChange={(e) =>
                  setCurrentBale({...currentBale, bale_weight_kg: e.target.value})
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={processing}
              className="w-full bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {processing ? "Processing..." : "Receive Bale"}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">
            Received Bales ({receivedBales.length})
          </h2>
          {receivedBales.length === 0 ? (
            <p className="text-gray-500">No bales received yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {receivedBales.map((bale, idx) => (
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
                        <div className="text-sm text-gray-600">
                          {bale.sku.sku_code} - {bale.sku.name}
                        </div>
                      )}
                      {bale.grade && (
                        <div className="text-sm text-gray-500">
                          Grade: {bale.grade}
                        </div>
                      )}
                      {bale.weight && (
                        <div className="text-sm text-gray-500">
                          Weight: {bale.weight} kg
                        </div>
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

