"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";

export default function CompleteShipmentButton({shipmentId}: {shipmentId: string}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    if (!confirm("Are you sure you want to complete this shipment? This will mark it as delivered and update deal line fulfillment.")) {
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`/api/shipments/${shipmentId}/complete`, {
        method: "POST",
      });

      const result = await response.json();

      if (!result.ok) {
        alert(result.error || "Failed to complete shipment");
        setLoading(false);
        return;
      }

      router.refresh();
    } catch (err) {
      alert("An unexpected error occurred");
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleComplete}
      disabled={loading}
      className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {loading ? "Completing..." : "Complete Shipment"}
    </button>
  );
}

