import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  IconButton,
  Chip,
  CircularProgress,
} from '@mui/material';
import {
  Visibility as ViewIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { Invoice, INVOICE_STATUSES, INVOICE_PAYMENT_STATUSES } from '../../types/invoice';
import toast from 'react-hot-toast';

const InvoicesPage: React.FC = () => {
  const { profile } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInvoices();
  }, []);

  const loadInvoices = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/invoices');
      setInvoices(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading invoices:', error);
      toast.error('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'success';
      case 'sent':
        return 'info';
      case 'partial':
        return 'warning';
      case 'draft':
        return 'default';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const canCreate = profile?.role === 'Administrator' || 
                    profile?.role === 'Manager' || 
                    profile?.role === 'Super Administrator' || 
                    profile?.role === 'Warehouse Staff';

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Invoices</Typography>
        {canCreate && (
          <Button variant="contained" color="primary">
            Create Invoice
          </Button>
        )}
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Invoice Number</TableCell>
              <TableCell>Sales Order</TableCell>
              <TableCell>Company</TableCell>
              <TableCell>Issue Date</TableCell>
              <TableCell>Due Date</TableCell>
              <TableCell>Total Amount</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Payment Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {invoices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No invoices found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell>{invoice.display_number}</TableCell>
                  <TableCell>
                    {invoice.sales_orders?.display_number || 'N/A'}
                  </TableCell>
                  <TableCell>
                    {invoice.sales_orders?.companies?.name || 'N/A'}
                  </TableCell>
                  <TableCell>{formatDate(invoice.issue_date)}</TableCell>
                  <TableCell>
                    {invoice.due_date ? formatDate(invoice.due_date) : 'N/A'}
                  </TableCell>
                  <TableCell>
                    {formatCurrency(invoice.total_amount, invoice.currency_code)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={INVOICE_STATUSES.find(s => s.value === invoice.status)?.label || invoice.status}
                      color={getStatusColor(invoice.status) as any}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={INVOICE_PAYMENT_STATUSES.find(s => s.value === invoice.payment_status)?.label || invoice.payment_status}
                      color={getStatusColor(invoice.payment_status) as any}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton size="small" color="primary">
                      <ViewIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

export default InvoicesPage;

