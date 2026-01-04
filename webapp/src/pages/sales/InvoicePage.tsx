import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  CircularProgress,
  Divider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Print as PrintIcon,
  PictureAsPdf as PdfIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { SalesOrderWithLines } from '../../types/sales';
import { Company } from '../../types/company';
import { SKU } from '../../types/sku';
import toast from 'react-hot-toast';

const InvoicePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<SalesOrderWithLines | null>(null);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      loadOrder();
      loadSKUs();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadOrder = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await apiClient.get(`/api/sales/orders/${id}`);
      setOrder(response.data.data);
    } catch (error: any) {
      console.error('Error loading order:', error);
      toast.error('Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  const loadSKUs = async () => {
    try {
      const response = await apiClient.get('/api/skus');
      setSkus(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading SKUs:', error);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = () => {
    // For now, use browser's print to PDF
    // In production, you might want to use a library like jsPDF or generate PDF on backend
    window.print();
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!order) {
    return (
      <Box>
        <Typography variant="h6" color="error">
          Order not found
        </Typography>
        <Button onClick={() => navigate('/sales')} startIcon={<ArrowBackIcon />}>
          Back to Sales Orders
        </Button>
      </Box>
    );
  }

  const company = (order as any).companies as Company | undefined;

  return (
    <Box>
      {/* Non-printable header with actions */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          mb: 3,
          '@media print': {
            display: 'none',
          },
        }}
      >
        <IconButton onClick={() => navigate('/sales')}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h4" component="h1">
          Invoice / Receipt
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <Button
          variant="outlined"
          startIcon={<PrintIcon />}
          onClick={handlePrint}
        >
          Print
        </Button>
        <Button
          variant="contained"
          startIcon={<PdfIcon />}
          onClick={handleExportPDF}
        >
          Export PDF
        </Button>
      </Box>

      {/* Printable invoice content */}
      <Paper
        className="invoice-paper"
        sx={{
          p: 4,
          '@media print': {
            boxShadow: 'none',
            p: 2,
            margin: 0,
          },
        }}
      >
        {/* Header with branding */}
        <Box sx={{ mb: 4, textAlign: 'center' }}>
          <Typography variant="h4" component="h1" fontWeight="bold" gutterBottom>
            BaleStream
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Invoice / Receipt
          </Typography>
        </Box>

        <Divider sx={{ mb: 3 }} />

        {/* Order and Company Info */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 4 }}>
          <Box>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Order Number
            </Typography>
            <Typography variant="h6" fontWeight="bold">
              {order.order_number}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              <strong>Date:</strong> {new Date(order.order_date).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </Typography>
            <Typography variant="body2">
              <strong>Status:</strong> {order.status}
            </Typography>
            {order.deal_id && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                <strong>Deal:</strong>{' '}
                <Button
                  size="small"
                  onClick={() => navigate(`/deals?type=sale&id=${order.deal_id}`)}
                  sx={{ textTransform: 'none', p: 0, minWidth: 'auto' }}
                >
                  View Deal
                </Button>
              </Typography>
            )}
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Bill To
            </Typography>
            <Typography variant="body1" fontWeight="bold">
              {company?.name || 'Unknown Company'}
            </Typography>
            {company?.phone && (
              <Typography variant="body2">Phone: {company.phone}</Typography>
            )}
            {company?.email && (
              <Typography variant="body2">Email: {company.email}</Typography>
            )}
            {company?.address && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                {company.address}
              </Typography>
            )}
            {order.shipping_address && (
              <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Ship To
                </Typography>
                <Typography variant="body2">
                  {order.shipping_address}
                  {order.shipping_city && `, ${order.shipping_city}`}
                  {order.shipping_country && `, ${order.shipping_country}`}
                  {order.shipping_postal_code && ` ${order.shipping_postal_code}`}
                </Typography>
              </Box>
            )}
          </Box>
        </Box>

        <Divider sx={{ mb: 3 }} />

        {/* Line Items Table */}
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Bale Code</strong></TableCell>
                <TableCell><strong>SKU</strong></TableCell>
                <TableCell><strong>Description</strong></TableCell>
                <TableCell><strong>Grade</strong></TableCell>
                <TableCell align="right"><strong>Unit Price</strong></TableCell>
                <TableCell align="right"><strong>Total</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {order.lines && order.lines.length > 0 ? (
                order.lines.map((line) => {
                  const sku = skus.find(s => s.id === line.sku_id);
                  const bale = (line as any).bales;
                  return (
                    <TableRow key={line.id}>
                      <TableCell>{bale?.bale_code || '-'}</TableCell>
                      <TableCell>{sku?.sku_code || '-'}</TableCell>
                      <TableCell>{sku?.name || 'Unknown SKU'}</TableCell>
                      <TableCell>{line.grade || '-'}</TableCell>
                      <TableCell align="right">
                        {line.unit_price_amount.toLocaleString()} {line.unit_price_currency}
                      </TableCell>
                      <TableCell align="right">
                        <strong>
                          {line.line_total_amount.toLocaleString()} {line.unit_price_currency}
                        </strong>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    No items
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
          <Box sx={{ width: 300 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography>Subtotal:</Typography>
              <Typography>{order.subtotal_amount.toLocaleString()} {order.currency_code}</Typography>
            </Box>
            {order.service_fee_amount > 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography>Service Fee:</Typography>
                <Typography>{order.service_fee_amount.toLocaleString()} {order.currency_code}</Typography>
              </Box>
            )}
            {order.vat_amount > 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography>VAT:</Typography>
                <Typography>{order.vat_amount.toLocaleString()} {order.currency_code}</Typography>
              </Box>
            )}
            <Divider sx={{ my: 2 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
              <Typography variant="h6" fontWeight="bold">
                Total:
              </Typography>
              <Typography variant="h6" fontWeight="bold">
                {order.total_amount.toLocaleString()} {order.currency_code}
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Payment Information */}
        {order.payment_method && (
          <Box sx={{ mt: 4 }}>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Payment Information
            </Typography>
            <Typography variant="body2">
              <strong>Payment Method:</strong> {order.payment_method}
            </Typography>
            <Typography variant="body2">
              <strong>Payment Status:</strong> {order.payment_status}
            </Typography>
            {order.payment_details && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                <strong>Details:</strong> {JSON.stringify(order.payment_details)}
              </Typography>
            )}
          </Box>
        )}

        {/* Footer */}
        <Box sx={{ mt: 6, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            Thank you for your business!
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
            BaleStream - Complete CRM for Mitumba Operations
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
};

export default InvoicePage;

