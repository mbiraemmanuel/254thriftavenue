"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {Profile} from "@/lib/auth";
import {canManageSettings, canManageUsers} from "@/lib/rbac";

interface NavBarProps {
  profile: Profile;
}

export default function NavBar({profile}: NavBarProps) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (response.ok) {
        router.push("/login");
        router.refresh();
      }
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const role = profile.role;

  return (
    <nav className="bg-white shadow-md">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-8">
            <Link href="/dashboard" className="text-xl font-bold text-gray-900">
              254 Thrift Avenue
            </Link>

            <div className="flex space-x-4">
              {canManageSettings(role) && (
                <>
                  <Link
                    href="/shipments"
                    className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Shipments
                  </Link>
                  <Link
                    href="/deals"
                    className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Deals
                  </Link>
                  <Link
                    href="/companies"
                    className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Companies
                  </Link>
                  <Link
                    href="/skus"
                    className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
                  >
                    SKUs
                  </Link>
                  <Link
                    href="/reports"
                    className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
                  >
                    Reports
                  </Link>
                </>
              )}

              {canManageUsers(role) && (
                <Link
                  href="/settings"
                  className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
                >
                  Settings
                </Link>
              )}

              <Link
                href="/settings/account"
                className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium"
              >
                My Account
              </Link>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="text-sm text-gray-600">
              {profile.full_name || "User"} ({role})
            </span>
            <button
              onClick={handleLogout}
              className="bg-red-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}

