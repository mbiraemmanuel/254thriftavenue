import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Paper,
  Typography,
  Button,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Card,
  CardContent,
  Grid,
  Divider,
  CircularProgress,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Delete as DeleteIcon,
  Save as SaveIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import ScanInput from '../../components/ScanInput';
import { SalesOrderLine, PAYMENT_METHODS } from '../../types/sales';
import { Company } from '../../types/company';
import { useAuth } from '../../contexts/AuthContext';
import { SKU } from '../../types/sku';
import toast from 'react-hot-toast';

const NewSalePage: React.FC = () => {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  
  const [orderId, setOrderId] = useState<string | null>(null);
  const [companyId, setCompanyId] = useState<string>('');
  const [warehouseId, setWarehouseId] = useState<string>(profile?.default_warehouse_id || '');
  const [paymentMethod, setPaymentMethod] = useState<string>('cash');
  const [serviceFee, setServiceFee] = useState<string>('0');
  const [vatPercent, setVatPercent] = useState<string>('0');
  const [shippingAddress, setShippingAddress] = useState<string>('');
  const [shippingCity, setShippingCity] = useState<string>('');
  const [shippingCountry, setShippingCountry] = useState<string>('');
  const [shippingPostalCode, setShippingPostalCode] = useState<string>('');
  const [lines, setLines] = useState<SalesOrderLine[]>([]);
  
  const [openCompanyDialog, setOpenCompanyDialog] = useState(false);
  const [newCompany, setNewCompany] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    contact_name: '', // For individual customers
  });

  useEffect(() => {
    loadCompanies();
    loadSKUs();
  }, []);

  useEffect(() => {
    if (orderId) {
      loadOrder();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const loadCompanies = async () => {
    try {
      // Load companies that are buyers (for sales)
      const response = await apiClient.get('/api/companies?is_buyer=true&is_active=true');
      setCompanies(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading companies:', error);
      toast.error('Failed to load companies');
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

  const loadOrder = async () => {
    if (!orderId) return;
    try {
      const response = await apiClient.get(`/api/sales/orders/${orderId}`);
      const order = response.data.data;
      setCompanyId(order.company_id);
      setWarehouseId(order.warehouse_id);
      setPaymentMethod(order.payment_method || 'cash');
      setServiceFee(order.service_fee_amount?.toString() || '0');
      setVatPercent(((order.vat_amount / order.subtotal_amount) * 100).toString() || '0');
      setLines(order.lines || []);
    } catch (error: any) {
      console.error('Error loading order:', error);
      toast.error('Failed to load order');
    }
  };

  const handleCreateOrder = async () => {
    if (!companyId || !warehouseId) {
      toast.error('Please select company and warehouse');
      return;
    }

    try {
      const response = await apiClient.post('/api/sales/orders', {
        company_id: companyId,
        warehouse_id: warehouseId,
        currency_code: 'KES',
        payment_method: paymentMethod,
        service_fee_amount: parseFloat(serviceFee) || 0,
        shipping_address: shippingAddress || null,
        shipping_city: shippingCity || null,
        shipping_country: shippingCountry || null,
        shipping_postal_code: shippingPostalCode || null,
      });
      setOrderId(response.data.data.id);
      toast.success('Order created');
    } catch (error: any) {
      console.error('Error creating order:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to create order');
    }
  };

  const handleScan = async (barcode: string) => {
    if (!orderId) {
      toast.error('Please create order first');
      return;
    }

    setScanning(true);
    try {
      await apiClient.post('/api/sales/scan', {
        bale_code: barcode,
        sales_order_id: orderId,
      });
      
      // Reload order to get updated lines and totals
      await loadOrder();
      toast.success('Bale added to order');
    } catch (error: any) {
      console.error('Error scanning bale:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to scan bale');
    } finally {
      setScanning(false);
    }
  };

  const handleRemoveLine = async (lineId: string) => {
    if (!orderId) return;
    try {
      await apiClient.delete(`/api/sales/orders/${orderId}/lines/${lineId}`);
      await loadOrder();
      toast.success('Line removed');
    } catch (error: any) {
      console.error('Error removing line:', error);
      toast.error('Failed to remove line');
    }
  };

  const handleUpdatePrice = async (lineId: string, newPrice: number) => {
    if (!orderId) return;
    try {
      await apiClient.patch(`/api/sales/orders/${orderId}/lines/${lineId}`, {
        unit_price_amount: newPrice,
      });
      await loadOrder();
    } catch (error: any) {
      console.error('Error updating price:', error);
      toast.error('Failed to update price');
    }
  };

  const handleCreateCompany = async () => {
    if (!newCompany.name) {
      toast.error('Company name is required');
      return;
    }

    try {
      // Create company with is_buyer = true
      const companyData: any = {
        name: newCompany.name,
        is_buyer: true,
        phone: newCompany.phone || null,
        email: newCompany.email || null,
        address: newCompany.address || null,
      };

      const response = await apiClient.post('/api/companies', companyData);
      const createdCompany = response.data.data;
      
      // If contact_name is provided, create a contact for individual customers
      if (newCompany.contact_name) {
        try {
          await apiClient.post(`/api/companies/${createdCompany.id}/contacts`, {
            full_name: newCompany.contact_name,
            phone: newCompany.phone || null,
            email: newCompany.email || null,
            is_primary: true,
          });
        } catch (contactError) {
          console.warn('Failed to create contact, but company was created:', contactError);
        }
      }

      setCompanies([...companies, createdCompany]);
      setCompanyId(createdCompany.id);
      setOpenCompanyDialog(false);
      setNewCompany({ name: '', phone: '', email: '', address: '', contact_name: '' });
      toast.success('Company created');
    } catch (error: any) {
      console.error('Error creating company:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to create company');
    }
  };

  const handleFinalize = async () => {
    if (!orderId) return;
    if (lines.length === 0) {
      toast.error('Cannot finalize order with no items');
      return;
    }

    setSaving(true);
    try {
      await apiClient.post(`/api/sales/orders/${orderId}/finalize`, {
        payment_method: paymentMethod,
        service_fee_amount: parseFloat(serviceFee) || 0,
        vat_percent: parseFloat(vatPercent) || 0,
      });
      toast.success('Order finalized successfully!');
      navigate(`/sales/${orderId}`);
    } catch (error: any) {
      console.error('Error finalizing order:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to finalize order');
    } finally {
      setSaving(false);
    }
  };

  const calculateTotals = () => {
    const subtotal = lines.reduce((sum, line) => sum + (line.line_total_amount || 0), 0);
    const serviceFeeAmount = parseFloat(serviceFee) || 0;
    const vatAmount = (subtotal * (parseFloat(vatPercent) || 0)) / 100;
    const total = subtotal + serviceFeeAmount + vatAmount;
    return { subtotal, serviceFeeAmount, vatAmount, total };
  };

  const totals = calculateTotals();

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <IconButton onClick={() => navigate('/sales')}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h4" component="h1">
          New Sale
        </Typography>
      </Box>

      {!orderId ? (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Create New Order
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <FormControl fullWidth>
                  <InputLabel>Company</InputLabel>
                  <Select
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                    label="Company"
                  >
                    <MenuItem value="">
                      <em>Select company</em>
                    </MenuItem>
                    {companies.map((company) => (
                      <MenuItem key={company.id} value={company.id}>
                        {company.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} md={6}>
                <Button
                  variant="outlined"
                  onClick={() => setOpenCompanyDialog(true)}
                  fullWidth
                >
                  Create New Company
                </Button>
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Warehouse ID"
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle1" gutterBottom>
                  Shipping Address (Optional)
                </Typography>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Shipping Address"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="City"
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Country"
                  value={shippingCountry}
                  onChange={(e) => setShippingCountry(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField
                  fullWidth
                  label="Postal Code"
                  value={shippingPostalCode}
                  onChange={(e) => setShippingPostalCode(e.target.value)}
                />
              </Grid>
              <Grid item xs={12}>
                <Button
                  variant="contained"
                  onClick={handleCreateOrder}
                  disabled={!companyId || !warehouseId}
                >
                  Create Order
                </Button>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={3}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Order Details
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <FormControl fullWidth>
                    <InputLabel>Payment Method</InputLabel>
                    <Select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      label="Payment Method"
                    >
                      {PAYMENT_METHODS.map((method) => (
                        <MenuItem key={method.value} value={method.value}>
                          {method.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <TextField
                    label="Service Fee"
                    type="number"
                    value={serviceFee}
                    onChange={(e) => setServiceFee(e.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="VAT %"
                    type="number"
                    value={vatPercent}
                    onChange={(e) => setVatPercent(e.target.value)}
                    fullWidth
                  />
                </Box>
              </CardContent>
            </Card>

            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Scan Bale
                </Typography>
                <ScanInput
                  onScan={handleScan}
                  disabled={scanning}
                  placeholder="Scan barcode..."
                />
              </CardContent>
            </Card>

            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Totals
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box display="flex" justifyContent="space-between">
                    <Typography>Subtotal:</Typography>
                    <Typography>{totals.subtotal.toLocaleString()} KES</Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between">
                    <Typography>Service Fee:</Typography>
                    <Typography>{totals.serviceFeeAmount.toLocaleString()} KES</Typography>
                  </Box>
                  <Box display="flex" justifyContent="space-between">
                    <Typography>VAT:</Typography>
                    <Typography>{totals.vatAmount.toLocaleString()} KES</Typography>
                  </Box>
                  <Divider />
                  <Box display="flex" justifyContent="space-between">
                    <Typography variant="h6">Total:</Typography>
                    <Typography variant="h6">{totals.total.toLocaleString()} KES</Typography>
                  </Box>
                </Box>
                <Button
                  variant="contained"
                  fullWidth
                  sx={{ mt: 2 }}
                  onClick={handleFinalize}
                  disabled={saving || lines.length === 0}
                  startIcon={<SaveIcon />}
                >
                  {saving ? 'Finalizing...' : 'Finalize Order'}
                </Button>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={8}>
            <Paper>
              <Box p={2}>
                <Typography variant="h6">Order Lines</Typography>
              </Box>
              <Divider />
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Bale Code</TableCell>
                      <TableCell>SKU</TableCell>
                      <TableCell>Grade</TableCell>
                      <TableCell>Unit Price</TableCell>
                      <TableCell>Total</TableCell>
                      <TableCell>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {lines.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} align="center">
                          <Typography variant="body2" color="text.secondary">
                            No items yet. Scan bales to add them to the order.
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ) : (
                      lines.map((line) => {
                        const sku = skus.find(s => s.id === line.sku_id);
                        const bale = (line as any).bales;
                        return (
                          <TableRow key={line.id}>
                            <TableCell>{bale?.bale_code || '-'}</TableCell>
                            <TableCell>
                              {sku ? `${sku.sku_code} - ${sku.name}` : 'Unknown SKU'}
                            </TableCell>
                            <TableCell>{line.grade || '-'}</TableCell>
                            <TableCell>
                              <TextField
                                type="number"
                                value={line.unit_price_amount}
                                onChange={(e) => {
                                  const newPrice = parseFloat(e.target.value);
                                  if (!isNaN(newPrice) && newPrice >= 0) {
                                    handleUpdatePrice(line.id, newPrice);
                                  }
                                }}
                                size="small"
                                sx={{ width: 120 }}
                              />
                            </TableCell>
                            <TableCell>
                              {line.line_total_amount.toLocaleString()} {line.unit_price_currency}
                            </TableCell>
                            <TableCell>
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleRemoveLine(line.id)}
                              >
                                <DeleteIcon />
                              </IconButton>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          </Grid>
        </Grid>
      )}

      {/* Create Company Dialog */}
      <Dialog open={openCompanyDialog} onClose={() => setOpenCompanyDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Company</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField
              label="Company Name *"
              value={newCompany.name}
              onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
              fullWidth
              required
            />
            <TextField
              label="Contact Name (for individual customers)"
              value={newCompany.contact_name}
              onChange={(e) => setNewCompany({ ...newCompany, contact_name: e.target.value })}
              fullWidth
              helperText="If this is an individual customer, enter their name here"
            />
            <TextField
              label="Phone"
              value={newCompany.phone}
              onChange={(e) => setNewCompany({ ...newCompany, phone: e.target.value })}
              fullWidth
            />
            <TextField
              label="Email"
              type="email"
              value={newCompany.email}
              onChange={(e) => setNewCompany({ ...newCompany, email: e.target.value })}
              fullWidth
            />
            <TextField
              label="Address"
              multiline
              rows={3}
              value={newCompany.address}
              onChange={(e) => setNewCompany({ ...newCompany, address: e.target.value })}
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCompanyDialog(false)}>Cancel</Button>
          <Button onClick={handleCreateCompany} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default NewSalePage;

