import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  CircularProgress,
  Card,
  CardContent,
  Grid,
  Chip,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Alert,
} from '@mui/material';
import {
  FileDownload as FileDownloadIcon,
  TrendingUp as TrendingUpIcon,
  ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../services/apiClient';
import { downloadCSV, downloadExcel } from '../../utils/export';
import { useReportPermissions } from '../../hooks/useReportPermissions';
import toast from 'react-hot-toast';

interface ContainerProfitData {
  container_id: string;
  container_code: string;
  total_bales: number;
  total_landed_cost: number;
  total_sales: number;
  profit: number;
  profit_margin_percent: number;
}

const ContainerProfitReportPage: React.FC = () => {
  const { containerId } = useParams<{ containerId?: string }>();
  const navigate = useNavigate();
  const { canAccessReport, loading: permissionsLoading } = useReportPermissions();
  const [containerIdInput, setContainerIdInput] = useState<string>(containerId || '');
  const [data, setData] = useState<ContainerProfitData | null>(null);
  const [loading, setLoading] = useState(false);
  const [containers, setContainers] = useState<any[]>([]);

  useEffect(() => {
    if (!permissionsLoading && canAccessReport('container_profit')) {
      loadContainers();
      if (containerId) {
        loadReport(containerId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerId, permissionsLoading, canAccessReport]);

  const loadContainers = async () => {
    try {
      const response = await apiClient.get('/api/containers');
      setContainers(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading containers:', error);
    }
  };

  const loadReport = async (id: string) => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await apiClient.get(`/api/reports/container-profit/${id}`);
      setData(response.data.data);
    } catch (error: any) {
      console.error('Error loading container profit report:', error);
      toast.error('Failed to load container profit report');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadReport = () => {
    if (containerIdInput) {
      loadReport(containerIdInput);
    }
  };

  const handleExportCSV = () => {
    if (!data) return;
    
    const exportData = [{
      'Container Code': data.container_code,
      'Total Bales': data.total_bales,
      'Total Landed Cost': data.total_landed_cost,
      'Total Sales': data.total_sales,
      'Profit': data.profit,
      'Profit Margin %': data.profit_margin_percent.toFixed(2),
    }];
    
    downloadCSV(exportData, `container-profit-${data.container_code}-${new Date().toISOString().split('T')[0]}`);
    toast.success('CSV exported successfully');
  };

  const handleExportExcel = () => {
    if (!data) return;
    
    const exportData = [{
      'Container Code': data.container_code,
      'Total Bales': data.total_bales,
      'Total Landed Cost': data.total_landed_cost,
      'Total Sales': data.total_sales,
      'Profit': data.profit,
      'Profit Margin %': data.profit_margin_percent.toFixed(2),
    }];
    
    downloadExcel(exportData, `container-profit-${data.container_code}-${new Date().toISOString().split('T')[0]}`);
    toast.success('Excel file exported successfully');
  };

  if (permissionsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!canAccessReport('container_profit')) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access the Container Profit Report. Please contact your administrator.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/reports')}
        >
          Back
        </Button>
        <TrendingUpIcon fontSize="large" />
        <Typography variant="h4" component="h1">
          Container Profit Report
        </Typography>
      </Box>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Box display="flex" gap={2} alignItems="flex-end">
          <FormControl sx={{ minWidth: 300 }}>
            <InputLabel>Select Container</InputLabel>
            <Select
              value={containerIdInput}
              onChange={(e) => setContainerIdInput(e.target.value)}
              label="Select Container"
            >
              <MenuItem value="">Select a container</MenuItem>
              {containers.map((container) => (
                <MenuItem key={container.id} value={container.id}>
                  {container.container_code} - {container.status}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            onClick={handleLoadReport}
            disabled={!containerIdInput || loading}
          >
            Load Report
          </Button>
        </Box>
      </Paper>

      {loading && (
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
          <CircularProgress />
        </Box>
      )}

      {data && !loading && (
        <>
          <Box display="flex" justifyContent="flex-end" mb={2}>
            <Box display="flex" gap={2}>
              <Button
                variant="outlined"
                startIcon={<FileDownloadIcon />}
                onClick={handleExportCSV}
              >
                Export CSV
              </Button>
              <Button
                variant="outlined"
                startIcon={<FileDownloadIcon />}
                onClick={handleExportExcel}
              >
                Export Excel
              </Button>
            </Box>
          </Box>

          <Grid container spacing={3} sx={{ mb: 3 }}>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Container
                  </Typography>
                  <Typography variant="h5" fontWeight="bold">
                    {data.container_code}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Total Bales: {data.total_bales}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Total Landed Cost
                  </Typography>
                  <Typography variant="h5" color="error">
                    {data.total_landed_cost.toLocaleString()} KES
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Total Sales
                  </Typography>
                  <Typography variant="h5" color="success.main">
                    {data.total_sales.toLocaleString()} KES
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Profit
                  </Typography>
                  <Typography 
                    variant="h5" 
                    color={data.profit >= 0 ? 'success.main' : 'error'}
                    fontWeight="bold"
                  >
                    {data.profit.toLocaleString()} KES
                  </Typography>
                  <Chip
                    label={`${data.profit_margin_percent.toFixed(2)}% margin`}
                    color={data.profit_margin_percent >= 0 ? 'success' : 'error'}
                    sx={{ mt: 1 }}
                  />
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
};

export default ContainerProfitReportPage;

