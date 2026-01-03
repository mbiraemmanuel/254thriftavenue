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
  CircularProgress,
  Chip,
  TextField,
  Grid,
  Card,
  CardContent,
  Alert,
} from '@mui/material';
import {
  FileDownload as FileDownloadIcon,
  Assessment as AssessmentIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { downloadCSV, downloadExcel } from '../../utils/export';
import { Company } from '../../types/company';
import { useReportPermissions } from '../../hooks/useReportPermissions';
import toast from 'react-hot-toast';

interface SalesReportData {
  summary: {
    total_orders: number;
    total_sales: number;
    period: {
      start_date: string | null;
      end_date: string | null;
    };
  };
  by_customer: Array<{
    customer_id: string; // This is actually company_id now
    customer_name: string; // This is actually company name
    company_name: string | null; // This will be null now
    order_count: number;
    total_sales: number;
    orders: any[];
  }>;
  orders: any[];
  lines: any[];
}

const SalesReportPage: React.FC = () => {
  const { canAccessReport, loading: permissionsLoading } = useReportPermissions();
  const [data, setData] = useState<SalesReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  useEffect(() => {
    if (!permissionsLoading && canAccessReport('sales')) {
      loadCompanies();
      loadReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permissionsLoading, canAccessReport]);

  useEffect(() => {
    if (canAccessReport('sales')) {
      loadReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate, selectedCustomerId]);

  const loadCompanies = async () => {
    try {
      // Load companies that are buyers (for sales reports)
      const response = await apiClient.get('/api/companies?is_buyer=true&is_active=true');
      setCompanies(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading companies:', error);
    }
  };

  const loadReport = async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (startDate) {
        params.startDate = startDate;
      }
      if (endDate) {
        params.endDate = endDate;
      }
      if (selectedCustomerId) {
        params.customerId = selectedCustomerId;
      }

      const response = await apiClient.get('/api/reports/sales', { params });
      setData(response.data.data);
    } catch (error: any) {
      console.error('Error loading sales report:', error);
      toast.error('Failed to load sales report');
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    if (!data) return;
    
    const exportData = data.by_customer.map(customer => ({
      'Customer Name': customer.customer_name,
      'Company': customer.company_name || '',
      'Order Count': customer.order_count,
      'Total Sales': customer.total_sales,
    }));
    
    downloadCSV(exportData, `sales-report-${new Date().toISOString().split('T')[0]}`);
    toast.success('CSV exported successfully');
  };

  const handleExportExcel = () => {
    if (!data) return;
    
    const exportData = data.by_customer.map(customer => ({
      'Customer Name': customer.customer_name,
      'Company': customer.company_name || '',
      'Order Count': customer.order_count,
      'Total Sales': customer.total_sales,
    }));
    
    downloadExcel(exportData, `sales-report-${new Date().toISOString().split('T')[0]}`);
    toast.success('Excel file exported successfully');
  };

  if (permissionsLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!canAccessReport('sales')) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access the Sales Report. Please contact your administrator.
        </Alert>
      </Box>
    );
  }

  if (loading && !data) {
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
          <AssessmentIcon fontSize="large" />
          <Typography variant="h4" component="h1">
            Sales Report
          </Typography>
        </Box>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={<FileDownloadIcon />}
            onClick={handleExportCSV}
            disabled={!data || data.by_customer.length === 0}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<FileDownloadIcon />}
            onClick={handleExportExcel}
            disabled={!data || data.by_customer.length === 0}
          >
            Export Excel
          </Button>
        </Box>
      </Box>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            label="Start Date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
        </Grid>
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            label="End Date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
        </Grid>
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            select
            label="Company"
            value={selectedCustomerId}
            onChange={(e) => setSelectedCustomerId(e.target.value)}
            SelectProps={{
              native: true,
            }}
          >
            <option value="">All Companies</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </TextField>
        </Grid>
      </Grid>

        {data && (
          <>
            <Grid container spacing={3} sx={{ mb: 3 }}>
              <Grid item xs={12} md={4}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Total Orders
                    </Typography>
                    <Typography variant="h4" color="primary">
                      {data.summary.total_orders}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={4}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Total Sales
                    </Typography>
                    <Typography variant="h4" color="success.main">
                      {data.summary.total_sales.toLocaleString()} KES
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} md={4}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Companies
                    </Typography>
                    <Typography variant="h4">
                      {data.by_customer.length}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            <Paper>
              <Box p={2}>
                <Typography variant="h6" gutterBottom>
                  Sales by Company
                </Typography>
              </Box>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell><strong>Company</strong></TableCell>
                      <TableCell><strong>Contact</strong></TableCell>
                      <TableCell align="right"><strong>Orders</strong></TableCell>
                      <TableCell align="right"><strong>Total Sales</strong></TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.by_customer.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} align="center">
                          <Typography variant="body2" color="text.secondary">
                            No sales data available for the selected period
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.by_customer.map((customer) => (
                        <TableRow key={customer.customer_id}>
                          <TableCell>{customer.customer_name}</TableCell>
                          <TableCell>-</TableCell>
                          <TableCell align="right">
                            <Chip label={customer.order_count} size="small" />
                          </TableCell>
                          <TableCell align="right">
                            <Typography variant="body1" fontWeight="bold">
                              {customer.total_sales.toLocaleString()} KES
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          </>
        )}
    </Box>
  );
};

export default SalesReportPage;

