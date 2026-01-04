import React from 'react';
import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/layout/Layout';
import DashboardPage from './pages/dashboard/DashboardPage';
import LoginPage from './pages/auth/LoginPage';
import CompaniesPage from './pages/companies/CompaniesPage';
import DealsPage from './pages/deals/DealsPage';
import ShipmentsPage from './pages/shipments/ShipmentsPage';
import InventoryPage from './pages/inventory/InventoryPage';
import BillsPage from './pages/bills/BillsPage';
import InvoicesPage from './pages/invoices/InvoicesPage';
import SKUsPage from './pages/skus/SKUsPage';
import ReceivingPage from './pages/receiving/ReceivingPage';
import SalesOrdersPage from './pages/sales/SalesOrdersPage';
import NewSalePage from './pages/sales/NewSalePage';
import InvoicePage from './pages/sales/InvoicePage';
import ReportsPage from './pages/reports/ReportsPage';
import StockReportPage from './pages/reports/StockReportPage';
import SalesReportPage from './pages/reports/SalesReportPage';
import ShipmentProfitReportPage from './pages/reports/ShipmentProfitReportPage';
import SettingsPage from './pages/settings/SettingsPage';
import FXRatesPage from './pages/settings/FXRatesPage';
import WarehousesPage from './pages/warehouses/WarehousesPage';

// Redirect component for container-profit to shipment-profit
const ContainerProfitRedirect: React.FC = () => {
  const { containerId } = useParams<{ containerId: string }>();
  return <Navigate to={`/reports/shipment-profit/${containerId || ''}`} replace />;
};

const App: React.FC = () => {
  const { user, loading } = useAuth();

  // Show loading only for a brief moment (max 2 seconds)
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Routes>
        <Route 
          path="/login" 
          element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} 
        />
        
        {user ? (
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="skus" element={<SKUsPage />} />
            {/* Redirect old container routes to shipments for backward compatibility */}
            <Route path="containers" element={<Navigate to="/shipments?direction=inbound" replace />} />
            <Route path="containers/:id" element={<Navigate to="/shipments/:id" replace />} />
            <Route path="receiving" element={<ReceivingPage />} />
            <Route path="sales" element={<SalesOrdersPage />} />
            <Route path="sales/new" element={<NewSalePage />} />
            <Route path="sales/:id" element={<InvoicePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="reports/stock" element={<StockReportPage />} />
            <Route path="reports/sales" element={<SalesReportPage />} />
            <Route path="reports/shipment-profit/:shipmentId?" element={<ShipmentProfitReportPage />} />
            {/* Redirect old container-profit route to shipment-profit */}
            <Route path="reports/container-profit" element={<Navigate to="/reports/shipment-profit" replace />} />
            <Route path="reports/container-profit/:containerId" element={<ContainerProfitRedirect />} />
            <Route path="settings" element={<SettingsPage />} />
            {/* Redirect old settings routes to new Settings page with appropriate tabs */}
            <Route path="settings/account" element={<Navigate to="/settings?tab=personal-settings" replace />} />
            <Route path="settings/reports-access" element={<Navigate to="/settings?tab=reports-access" replace />} />
            <Route path="settings/users" element={<Navigate to="/settings?tab=manage-users" replace />} />
            <Route path="settings/system" element={<Navigate to="/settings?tab=system-settings" replace />} />
            <Route path="settings/global" element={<Navigate to="/settings?tab=global-settings" replace />} />
            <Route path="settings/fx-rates" element={<FXRatesPage />} />
            {/* Redirect old bales/labels route to receiving tab for backward compatibility */}
            <Route path="bales/labels" element={<Navigate to="/receiving?tab=labels" replace />} />
            <Route path="warehouses" element={<WarehousesPage />} />
            <Route path="companies" element={<CompaniesPage />} />
            <Route path="deals" element={<DealsPage />} />
            <Route path="shipments" element={<ShipmentsPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="bills" element={<BillsPage />} />
            <Route path="invoices" element={<InvoicesPage />} />
          </Route>
        ) : (
          <Route path="*" element={<Navigate to="/login" replace />} />
        )}
      </Routes>
    </ErrorBoundary>
  );
};

export default App;

