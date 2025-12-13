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
import SKUsPage from './pages/skus/SKUsPage';
import ContainersPage from './pages/containers/ContainersPage';
import ContainerDetailPage from './pages/containers/ContainerDetailPage';
import ReceivingPage from './pages/receiving/ReceivingPage';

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
            <Route path="companies" element={<CompaniesPage />} />
            <Route path="deals" element={<DealsPage />} />
            <Route path="shipments" element={<ShipmentsPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="bills" element={<BillsPage />} />
          </Route>
        ) : (
          <Route path="*" element={<Navigate to="/login" replace />} />
        )}
      </Routes>
    </ErrorBoundary>
  );
};

export default App;

