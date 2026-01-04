import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  CircularProgress,
  Alert,
  Tooltip,
} from '@mui/material';
import { Save as SaveIcon } from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface ReportPermissionMatrix {
  [reportCode: string]: {
    [role: string]: boolean;
  };
}

interface Report {
  code: string;
  name: string;
}

interface ReportPermissionsData {
  reports: Report[];
  roles: string[];
  matrix: ReportPermissionMatrix;
}

interface ReportsAccessPageProps {
  hideHeader?: boolean;
}

const ReportsAccessPage: React.FC<ReportsAccessPageProps> = ({ hideHeader = false }) => {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<ReportPermissionsData | null>(null);
  const [matrix, setMatrix] = useState<ReportPermissionMatrix>({});

  useEffect(() => {
    if (profile && ['Administrator', 'Manager', 'Super Administrator'].includes(profile.role)) {
      loadPermissions();
    }
  }, [profile]);

  const loadPermissions = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/report-permissions');
      if (response.data?.success && response.data?.data) {
        setData(response.data.data);
        setMatrix(response.data.data.matrix);
      }
    } catch (error: any) {
      console.error('Error loading report permissions:', error);
      toast.error('Failed to load report permissions');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = (reportCode: string, role: string) => {
    // Super Administrators and Administrators always have access (can't toggle)
    if (role === 'Super Administrator' || role === 'Administrator') {
      return;
    }

    setMatrix(prev => ({
      ...prev,
      [reportCode]: {
        ...prev[reportCode],
        [role]: !prev[reportCode]?.[role],
      },
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const response = await apiClient.put('/api/report-permissions', { matrix });
      if (response.data?.success) {
        toast.success('Report permissions saved successfully');
        await loadPermissions(); // Reload to ensure sync
      }
    } catch (error: any) {
      console.error('Error saving report permissions:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save report permissions');
    } finally {
      setSaving(false);
    }
  };

  if (!profile || !['Administrator', 'Manager', 'Super Administrator'].includes(profile.role)) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access this page. Administrator, Manager, or Super Administrator role required.
        </Alert>
      </Box>
    );
  }

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!data) {
    return (
      <Box>
        <Alert severity="error">Failed to load report permissions data</Alert>
      </Box>
    );
  }

  return (
    <Box>
      {!hideHeader && (
        <Box mb={3}>
          <Typography variant="h4" component="h1">
            Reports Access
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Control which roles can access which reports. Super Administrators and Administrators always have access to all reports.
          </Typography>
        </Box>
      )}

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 'bold', position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 1 }}>
                  Report
                </TableCell>
                {data.roles.map((role) => (
                  <TableCell key={role} align="center" sx={{ fontWeight: 'bold' }}>
                    {role}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.reports.map((report) => (
                <TableRow key={report.code}>
                  <TableCell
                    sx={{
                      fontWeight: 'medium',
                      position: 'sticky',
                      left: 0,
                      bgcolor: 'background.paper',
                      zIndex: 1,
                    }}
                  >
                    {report.name}
                  </TableCell>
                  {data.roles.map((role) => {
                    const isAdmin = role === 'Super Administrator' || role === 'Administrator';
                    const hasAccess = isAdmin ? true : (matrix[report.code]?.[role] || false);

                    return (
                      <TableCell key={`${report.code}-${role}`} align="center">
                        {isAdmin ? (
                          <Tooltip title="Super Administrators and Administrators always have access">
                            <Checkbox
                              checked={true}
                              disabled
                              sx={{ cursor: 'not-allowed' }}
                            />
                          </Tooltip>
                        ) : (
                          <Checkbox
                            checked={hasAccess}
                            onChange={() => handleToggle(report.code, role)}
                          />
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Box display="flex" justifyContent="flex-end" alignItems="center" sx={{ p: 3, borderTop: 1, borderColor: 'divider' }}>
          <Button
            variant="contained"
            startIcon={<SaveIcon />}
            onClick={handleSave}
            disabled={saving}
            size="large"
          >
            {saving ? 'Saving...' : 'Save Permissions'}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
};

export default ReportsAccessPage;

