import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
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
import ContainersPage from './pages/containers/ContainersPage';
import ContainerDetailPage from './pages/containers/ContainerDetailPage';
import ReceivingPage from './pages/receiving/ReceivingPage';
import SalesOrdersPage from './pages/sales/SalesOrdersPage';
import NewSalePage from './pages/sales/NewSalePage';
import InvoicePage from './pages/sales/InvoicePage';
import ReportsPage from './pages/reports/ReportsPage';
import StockReportPage from './pages/reports/StockReportPage';
import SalesReportPage from './pages/reports/SalesReportPage';
import ContainerProfitReportPage from './pages/reports/ContainerProfitReportPage';
import UsersPage from './pages/settings/UsersPage';
import GlobalSettingsPage from './pages/settings/GlobalSettingsPage';
import FXRatesPage from './pages/settings/FXRatesPage';
import SystemSettingsPage from './pages/settings/SystemSettingsPage';
import ReportsAccessPage from './pages/settings/ReportsAccessPage';
import AccountSettingsPage from './pages/settings/AccountSettingsPage';
import BaleLabelsPage from './pages/bales/BaleLabelsPage';
import WarehousesPage from './pages/warehouses/WarehousesPage';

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
            <Route path="containers" element={<ContainersPage />} />
            <Route path="containers/:id" element={<ContainerDetailPage />} />
            <Route path="receiving" element={<ReceivingPage />} />
            <Route path="sales" element={<SalesOrdersPage />} />
            <Route path="sales/new" element={<NewSalePage />} />
            <Route path="sales/:id" element={<InvoicePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="reports/stock" element={<StockReportPage />} />
            <Route path="reports/sales" element={<SalesReportPage />} />
            <Route path="reports/container-profit/:containerId?" element={<ContainerProfitReportPage />} />
            <Route path="settings/users" element={<UsersPage />} />
            <Route path="settings/global" element={<GlobalSettingsPage />} />
            <Route path="settings/fx-rates" element={<FXRatesPage />} />
            <Route path="settings/system" element={<SystemSettingsPage />} />
            <Route path="settings/reports-access" element={<ReportsAccessPage />} />
            <Route path="settings/account" element={<AccountSettingsPage />} />
            <Route path="bales/labels" element={<BaleLabelsPage />} />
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

