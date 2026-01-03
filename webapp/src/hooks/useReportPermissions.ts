import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import apiClient from '../services/apiClient';

interface ReportPermissions {
  [reportCode: string]: boolean;
}

export const useReportPermissions = () => {
  const { profile } = useAuth();
  const [permissions, setPermissions] = useState<ReportPermissions>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile) {
      loadPermissions();
    }
  }, [profile]);

  const loadPermissions = async () => {
    if (!profile) {
      setLoading(false);
      return;
    }

    // Super Administrators and Administrators always have access
    if (profile.role === 'Super Administrator' || profile.role === 'Administrator') {
      setPermissions({
        stock: true,
        sales: true,
        container_profit: true,
      });
      setLoading(false);
      return;
    }

    try {
      const reportCodes = ['stock', 'sales', 'container_profit'];
      const permissionChecks = await Promise.all(
        reportCodes.map(async (code) => {
          try {
            const response = await apiClient.get(`/api/report-permissions/check/${code}`);
            return { code, canAccess: response.data?.data?.canAccess || false };
          } catch (error) {
            console.error(`Error checking permission for ${code}:`, error);
            return { code, canAccess: false };
          }
        })
      );

      const perms: ReportPermissions = {};
      permissionChecks.forEach(({ code, canAccess }) => {
        perms[code] = canAccess;
      });

      setPermissions(perms);
    } catch (error) {
      console.error('Error loading report permissions:', error);
      setPermissions({});
    } finally {
      setLoading(false);
    }
  };

  const canAccessReport = (reportCode: string): boolean => {
    if (profile?.role === 'Super Administrator' || profile?.role === 'Administrator') {
      return true;
    }
    return permissions[reportCode] || false;
  };

  const hasAnyReportAccess = (): boolean => {
    if (profile?.role === 'Super Administrator' || profile?.role === 'Administrator') {
      return true;
    }
    return Object.values(permissions).some(access => access === true);
  };

  return {
    permissions,
    loading,
    canAccessReport,
    hasAnyReportAccess,
    reloadPermissions: loadPermissions,
  };
};

