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

interface ShipmentProfitData {
  shipment_id: string;
  shipment_number: string;
  display_number: string;
  total_bales: number;
  total_landed_cost: number;
  total_sales: number;
  profit: number;
  profit_margin_percent: number;
}

const ShipmentProfitReportPage: React.FC = () => {
  const { shipmentId } = useParams<{ shipmentId?: string }>();
  const navigate = useNavigate();
  const { canAccessReport, loading: permissionsLoading } = useReportPermissions();
  const [shipmentIdInput, setShipmentIdInput] = useState<string>(shipmentId || '');
  const [data, setData] = useState<ShipmentProfitData | null>(null);
  const [loading, setLoading] = useState(false);
  const [shipments, setShipments] = useState<any[]>([]);

  useEffect(() => {
    if (!permissionsLoading && canAccessReport('shipment_profit')) {
      loadShipments();
      if (shipmentId) {
        loadReport(shipmentId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shipmentId, permissionsLoading, canAccessReport]);

  const loadShipments = async () => {
    try {
      const response = await apiClient.get('/api/shipments?direction=inbound');
      setShipments(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading shipments:', error);
    }
  };

  const loadReport = async (id: string) => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await apiClient.get(`/api/reports/shipment-profit/${id}`);
      setData(response.data.data);
    } catch (error: any) {
      console.error('Error loading shipment profit report:', error);
      toast.error('Failed to load shipment profit report');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadReport = () => {
    if (shipmentIdInput) {
      loadReport(shipmentIdInput);
    }
  };

  const handleExportCSV = () => {
    if (!data) return;
    
    const exportData = [{
      'Shipment Number': data.shipment_number || data.display_number,
      'Total Bales': data.total_bales,
      'Total Landed Cost': data.total_landed_cost,
      'Total Sales': data.total_sales,
      'Profit': data.profit,
      'Profit Margin %': data.profit_margin_percent.toFixed(2),
    }];
    
    downloadCSV(exportData, `shipment-profit-${data.shipment_number || data.display_number}-${new Date().toISOString().split('T')[0]}`);
    toast.success('CSV exported successfully');
  };

  const handleExportExcel = () => {
    if (!data) return;
    
    const exportData = [{
      'Shipment Number': data.shipment_number || data.display_number,
      'Total Bales': data.total_bales,
      'Total Landed Cost': data.total_landed_cost,
      'Total Sales': data.total_sales,
      'Profit': data.profit,
      'Profit Margin %': data.profit_margin_percent.toFixed(2),
    }];
    
    downloadExcel(exportData, `shipment-profit-${data.shipment_number || data.display_number}-${new Date().toISOString().split('T')[0]}`);
    toast.success('Excel file exported successfully');
  };

  if (permissionsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!canAccessReport('shipment_profit')) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access the Shipment Profit Report. Please contact your administrator.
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
          Shipment Profit Report
        </Typography>
      </Box>

      <Paper sx={{ p: 3, mb: 3 }}>
        <Box display="flex" gap={2} alignItems="flex-end">
          <FormControl sx={{ minWidth: 300 }}>
            <InputLabel>Select Shipment</InputLabel>
            <Select
              value={shipmentIdInput}
              onChange={(e) => setShipmentIdInput(e.target.value)}
              label="Select Shipment"
            >
              <MenuItem value="">Select a shipment</MenuItem>
              {shipments.map((shipment) => (
                <MenuItem key={shipment.id} value={shipment.id}>
                  {shipment.display_number || shipment.shipment_number} - {shipment.status}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            onClick={handleLoadReport}
            disabled={!shipmentIdInput || loading}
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
                    Shipment
                  </Typography>
                  <Typography variant="h5" fontWeight="bold">
                    {data.display_number || data.shipment_number}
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

export default ShipmentProfitReportPage;

