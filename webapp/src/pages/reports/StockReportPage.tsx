import React, { useState, useEffect, useRef } from 'react';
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
  CircularProgress,
  Chip,
  Alert,
} from '@mui/material';
import {
  FileDownload as FileDownloadIcon,
  TableChart as TableChartIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { downloadCSV, downloadExcel } from '../../utils/export';
import { useReportPermissions } from '../../hooks/useReportPermissions';
import toast from 'react-hot-toast';

interface StockReportRow {
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name: string;
  category: string;
  sku_id: string;
  sku_code: string;
  sku_name: string;
  grade: string | null;
  count: number;
}

const StockReportPage: React.FC = () => {
  const { canAccessReport, loading: permissionsLoading } = useReportPermissions();
  const [data, setData] = useState<StockReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (!permissionsLoading && canAccessReport('stock') && !hasLoadedRef.current) {
      hasLoadedRef.current = true;
      loadReport();
    }
  }, [permissionsLoading]); // Only depend on permissionsLoading

  const loadReport = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/reports/stock');
      setData(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading stock report:', error);
      toast.error('Failed to load stock report');
      hasLoadedRef.current = false; // Allow retry on error
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    const exportData = data.map(row => ({
      'Warehouse Code': row.warehouse_code,
      'Warehouse Name': row.warehouse_name,
      'Category': row.category,
      'SKU Code': row.sku_code,
      'SKU Name': row.sku_name,
      'Grade': row.grade || '',
      'Count': row.count,
    }));
    downloadCSV(exportData, `stock-report-${new Date().toISOString().split('T')[0]}`);
    toast.success('CSV exported successfully');
  };

  const handleExportExcel = () => {
    const exportData = data.map(row => ({
      'Warehouse Code': row.warehouse_code,
      'Warehouse Name': row.warehouse_name,
      'Category': row.category,
      'SKU Code': row.sku_code,
      'SKU Name': row.sku_name,
      'Grade': row.grade || '',
      'Count': row.count,
    }));
    downloadExcel(exportData, `stock-report-${new Date().toISOString().split('T')[0]}`);
    toast.success('Excel file exported successfully');
  };

  const totalBales = data.reduce((sum, row) => sum + row.count, 0);

  if (permissionsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!canAccessReport('stock')) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access the Stock Report. Please contact your administrator.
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

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Box display="flex" alignItems="center" gap={2}>
          <TableChartIcon fontSize="large" />
          <Typography variant="h4" component="h1">
            Stock Report
          </Typography>
        </Box>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={<FileDownloadIcon />}
            onClick={handleExportCSV}
            disabled={data.length === 0}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<FileDownloadIcon />}
            onClick={handleExportExcel}
            disabled={data.length === 0}
          >
            Export Excel
          </Button>
        </Box>
      </Box>

      <Paper>
        <Box p={2}>
          <Typography variant="h6" gutterBottom>
            Summary
          </Typography>
          <Box display="flex" gap={2}>
            <Chip label={`Total Bales: ${totalBales}`} color="primary" />
            <Chip label={`Warehouses: ${new Set(data.map(d => d.warehouse_id)).size}`} />
            <Chip label={`SKUs: ${new Set(data.map(d => d.sku_id)).size}`} />
          </Box>
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Warehouse</strong></TableCell>
                <TableCell><strong>Category</strong></TableCell>
                <TableCell><strong>SKU Code</strong></TableCell>
                <TableCell><strong>SKU Name</strong></TableCell>
                <TableCell><strong>Grade</strong></TableCell>
                <TableCell align="right"><strong>Count</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No stock data available
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                data.map((row, index) => (
                  <TableRow key={`${row.warehouse_id}-${row.sku_id}-${row.grade || 'null'}-${index}`}>
                    <TableCell>{row.warehouse_name} ({row.warehouse_code})</TableCell>
                    <TableCell>{row.category}</TableCell>
                    <TableCell>{row.sku_code}</TableCell>
                    <TableCell>{row.sku_name}</TableCell>
                    <TableCell>{row.grade || '-'}</TableCell>
                    <TableCell align="right">
                      <Chip label={row.count} color="primary" size="small" />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
};

export default StockReportPage;

