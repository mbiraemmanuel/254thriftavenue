import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Chip,
  CircularProgress,
  IconButton,
} from '@mui/material';
import { Add as AddIcon, Visibility as VisibilityIcon } from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { SalesOrder, SALES_ORDER_STATUSES } from '../../types/sales';
import toast from 'react-hot-toast';

const SalesOrdersPage: React.FC = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/sales/orders');
      setOrders(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading sales orders:', error);
      toast.error('Failed to load sales orders');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft':
        return 'default';
      case 'finalized':
        return 'success';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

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
        <Typography variant="h4" component="h1">
          Sales Orders
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/sales/new')}
        >
          New Sale
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Order Number</TableCell>
              <TableCell>Company</TableCell>
              <TableCell>Deal</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Shipping Address</TableCell>
              <TableCell>Total Amount</TableCell>
              <TableCell>Payment Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No sales orders yet. Create your first sale to get started.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight="bold">
                      {order.display_number || order.order_number}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {(order as any).companies?.name || 'Unknown Company'}
                  </TableCell>
                  <TableCell>
                    {order.deal_id ? (
                      <Button
                        size="small"
                        onClick={() => navigate(`/deals?type=sale&id=${order.deal_id}`)}
                        sx={{ textTransform: 'none' }}
                      >
                        View Deal
                      </Button>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        No Deal
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    {new Date(order.order_date).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={SALES_ORDER_STATUSES.find(s => s.value === order.status)?.label || order.status}
                      color={getStatusColor(order.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {order.shipping_address ? (
                      <Typography variant="body2" noWrap title={`${order.shipping_address}, ${order.shipping_city || ''}, ${order.shipping_country || ''}`}>
                        {order.shipping_address}
                        {order.shipping_city && `, ${order.shipping_city}`}
                      </Typography>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Not set
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    {order.total_amount.toLocaleString()} {order.currency_code}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={order.payment_status}
                      color={order.payment_status === 'paid' ? 'success' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      onClick={() => navigate(`/sales/${order.id}`)}
                      title="View Invoice"
                    >
                      <VisibilityIcon />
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

export default SalesOrdersPage;

