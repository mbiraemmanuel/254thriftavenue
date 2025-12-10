import {getCurrentProfile} from "@/lib/auth";
import {canManageSales, canViewFinancials, canManageSettings, canManageUsers} from "@/lib/rbac";
import Link from "next/link";

export default async function DashboardPage() {
  try {
    const profile = await getCurrentProfile();
    if (!profile) {
      return (
        <div className="p-8">
          <h1 className="text-2xl font-bold">Loading...</h1>
        </div>
      );
    }

    const role = profile.role;

    return (
      <div>
        <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
        <p className="text-gray-600 mb-8">Welcome, {profile.full_name || "User"}!</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/*Warehouse Staff & Manager Tiles */}
          {canManageSales(role) && (
            <>
              <DashboardTile
                title="Receive Inbound Shipment"
                description="Scan and receive incoming shipments"
                href="/shipments/receive"
                icon="📦"
              />
              <DashboardTile
                title="Create Deal"
                description="Create a new purchase or sale deal"
                href="/deals/new"
                icon="💰"
              />
              <DashboardTile
                title="View Stock"
                description="View current inventory levels"
                href="/inventory/bales"
                icon="📊"
              />
            </>
          )}

          {/*Manager & Admin Tiles */}
          {canManageSettings(role) && (
            <>
              <DashboardTile
                title="Shipments"
                description="Manage inbound and outbound shipments"
                href="/shipments"
                icon="🚢"
              />
              <DashboardTile
                title="Deals"
                description="Manage purchase and sale deals"
                href="/deals"
                icon="🤝"
              />
              <DashboardTile
                title="Companies"
                description="Manage suppliers, buyers, and partners"
                href="/companies"
                icon="🏢"
              />
              <DashboardTile
                title="SKUs & Prices"
                description="Manage product catalog and pricing"
                href="/skus"
                icon="🏷️"
              />
              <DashboardTile
                title="Reports"
                description="View sales and inventory reports"
                href="/reports"
                icon="📈"
              />
            </>
          )}

          {/*Accountant Tiles */}
          {canViewFinancials(role) && (
            <>
              <DashboardTile
                title="Deals"
                description="View all purchase and sale deals"
                href="/deals"
                icon="💵"
              />
              <DashboardTile
                title="Bills"
                description="View vendor bills and expenses"
                href="/bills"
                icon="🧾"
              />
              <DashboardTile
                title="Profit Analysis"
                description="Analyze profit margins"
                href="/reports/profit"
                icon="📊"
              />
              <DashboardTile
                title="Exports"
                description="Export financial data"
                href="/reports/exports"
                icon="📤"
              />
            </>
          )}

          {/*Admin Only Tiles */}
          {canManageUsers(role) && (
            <>
              <DashboardTile
                title="System Settings"
                description="Configure application settings"
                href="/settings/system"
                icon="⚙️"
              />
              <DashboardTile
                title="User Management"
                description="Manage users and roles"
                href="/settings/users"
                icon="👥"
              />
              <DashboardTile
                title="Warehouses"
                description="Manage warehouse locations"
                href="/settings/warehouses"
                icon="🏭"
              />
            </>
          )}

          {/*Viewer Tiles */}
          {role === "viewer" && (
            <>
              <DashboardTile
                title="View Stock"
                description="View current inventory levels"
                href="/inventory/bales"
                icon="📊"
              />
              <DashboardTile
                title="View Deals"
                description="View deals (read-only)"
                href="/deals"
                icon="💵"
              />
            </>
          )}
        </div>
      </div>
    );
  } catch (error) {
    console.error("Dashboard error:", error);
    return (
      <div className="p-8">
        <h1 className="text-3xl font-bold mb-6">Error</h1>
        <p className="text-red-600 mb-4">An error occurred while loading the dashboard.</p>
        <pre className="mt-4 text-sm bg-gray-100 p-4 rounded">{String(error)}</pre>
      </div>
    );
  }
}

function DashboardTile({
  title,
  description,
  href,
  icon,
}: {
  title: string;
  description: string;
  href: string;
  icon: string;
}) {
  return (
    <Link
      href={href}
      className="block p-6 bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow"
    >
      <div className="text-4xl mb-4">{icon}</div>
      <h2 className="text-xl font-semibold mb-2">{title}</h2>
      <p className="text-gray-600">{description}</p>
    </Link>
  );
}

