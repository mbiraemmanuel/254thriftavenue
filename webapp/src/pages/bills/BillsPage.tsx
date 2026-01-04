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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
  FormControl,
  InputLabel,
  Select,
  Grid,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Print as PrintIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import {
  Bill,
  CreateBillRequest,
  UpdateBillRequest,
  BillLine,
  CreateBillLineRequest,
  BILL_STATUSES,
} from '../../types/bill';
import { Company } from '../../types/company';
import { Shipment } from '../../types/shipment';
import { CurrencyCode, CURRENCIES } from '../../types/fx';
import { exportToCSV, exportToExcel } from '../../utils/export';
import toast from 'react-hot-toast';

const BillsPage: React.FC = () => {
  const { profile } = useAuth();
  const [bills, setBills] = useState<Bill[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [openBillDialog, setOpenBillDialog] = useState(false);
  const [openViewDialog, setOpenViewDialog] = useState(false);
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [viewingBill, setViewingBill] = useState<Bill | null>(null);
  const [billLines, setBillLines] = useState<BillLine[]>([]);
  const [loadingBillLines, setLoadingBillLines] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    company_id: '',
    shipment_id: '',
  });

  const [billFormData, setBillFormData] = useState<CreateBillRequest>({
    company_id: '',
    shipment_id: '',
    issue_date: new Date().toISOString().split('T')[0],
    due_date: '',
    amount: 0,
    currency_code: 'USD',
    status: 'draft',
    notes: '',
  });

  const canEdit = profile?.role === 'Administrator' || profile?.role === 'Manager' || profile?.role === 'Accountant';

  useEffect(() => {
    loadCompanies();
    loadShipments();
  }, []);

  useEffect(() => {
    loadBills();
  }, [filters]);

  const loadCompanies = async () => {
    try {
      const response = await apiClient.get('/api/companies');
      setCompanies(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading companies:', error);
    }
  };

  const loadShipments = async () => {
    try {
      const response = await apiClient.get('/api/shipments');
      setShipments(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading shipments:', error);
    }
  };

  const loadBills = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.company_id) params.append('company_id', filters.company_id);
      if (filters.shipment_id) params.append('shipment_id', filters.shipment_id);

      const response = await apiClient.get(`/api/bills?${params.toString()}`);
      setBills(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading bills:', error);
      toast.error('Failed to load bills');
    } finally {
      setLoading(false);
    }
  };

  const loadBillDetails = async (billId: string) => {
    try {
      const response = await apiClient.get(`/api/bills/${billId}`);
      return response.data.data;
    } catch (error: any) {
      console.error('Error loading bill details:', error);
      toast.error('Failed to load bill details');
      return null;
    }
  };

  const loadBillLines = async (billId: string) => {
    try {
      setLoadingBillLines(true);
      const response = await apiClient.get(`/api/bills/${billId}/lines`);
      setBillLines(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading bill lines:', error);
      // Don't show error if bill has no lines yet
      if (error.response?.status !== 404) {
        toast.error('Failed to load bill lines');
      }
      setBillLines([]);
    } finally {
      setLoadingBillLines(false);
    }
  };

  const handleOpenBillDialog = async (bill?: Bill) => {
    if (bill) {
      const fullBill = await loadBillDetails(bill.id);
      setEditingBill(fullBill || bill);
      setBillFormData({
        company_id: bill.company_id || '',
        shipment_id: bill.shipment_id || '',
        issue_date: bill.issue_date,
        due_date: bill.due_date || '',
        amount: bill.amount,
        currency_code: bill.currency_code || 'USD',
        status: bill.status,
        notes: bill.notes || '',
      });
      await loadBillLines(bill.id);
    } else {
      setEditingBill(null);
      setBillFormData({
        company_id: '',
        shipment_id: '',
        issue_date: new Date().toISOString().split('T')[0],
        due_date: '',
        amount: 0,
        currency_code: 'USD',
        status: 'draft',
        notes: '',
      });
      setBillLines([]);
    }
    setOpenBillDialog(true);
  };

  const handleCloseBillDialog = () => {
    setOpenBillDialog(false);
    setEditingBill(null);
    setBillLines([]);
  };

  const handleAddBillLine = () => {
    const nextLineNumber = billLines.length > 0 
      ? Math.max(...billLines.map(l => l.line_number)) + 1 
      : 1;
    const newLine: BillLine = {
      id: `temp-${Date.now()}`,
      bill_id: editingBill?.id || '',
      line_number: nextLineNumber,
      description: '',
      amount: 0,
      currency_code: billFormData.currency_code || 'USD',
      organization_id: profile?.organization_id || '',
      is_test: profile?.test_mode_enabled || false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setBillLines([...billLines, newLine]);
  };

  const handleUpdateBillLine = (lineId: string, updates: Partial<BillLine>) => {
    setBillLines(billLines.map(line => 
      line.id === lineId ? { ...line, ...updates } : line
    ));
  };

  const handleDeleteBillLine = async (lineId: string) => {
    if (lineId.startsWith('temp-')) {
      // Temporary line, just remove from state
      setBillLines(billLines.filter(line => line.id !== lineId));
      return;
    }

    if (!editingBill) return;

    try {
      await apiClient.delete(`/api/bills/${editingBill.id}/lines/${lineId}`);
      toast.success('Bill line deleted successfully');
      await loadBillLines(editingBill.id);
    } catch (error: any) {
      console.error('Error deleting bill line:', error);
      toast.error(error.response?.data?.error || 'Failed to delete bill line');
    }
  };

  const handleSaveBillLine = async (line: BillLine) => {
    if (!editingBill) return;

    try {
      if (line.id.startsWith('temp-')) {
        // Create new line
        await apiClient.post(`/api/bills/${editingBill.id}/lines`, {
          line_number: line.line_number,
          description: line.description,
          amount: line.amount,
          currency_code: line.currency_code,
        });
        toast.success('Bill line added successfully');
      } else {
        // Update existing line
        await apiClient.patch(`/api/bills/${editingBill.id}/lines/${line.id}`, {
          line_number: line.line_number,
          description: line.description,
          amount: line.amount,
          currency_code: line.currency_code,
        });
        toast.success('Bill line updated successfully');
      }
      await loadBillLines(editingBill.id);
    } catch (error: any) {
      console.error('Error saving bill line:', error);
      toast.error(error.response?.data?.error || 'Failed to save bill line');
    }
  };

  const handleSubmitBill = async () => {
    try {
      let billId: string;
      if (editingBill) {
        await apiClient.patch(`/api/bills/${editingBill.id}`, billFormData);
        billId = editingBill.id;
        toast.success('Bill updated successfully');
      } else {
        const response = await apiClient.post('/api/bills', billFormData);
        billId = response.data.data.id;
        toast.success('Bill created successfully');
      }

      // Save all bill lines
      for (const line of billLines) {
        if (line.id.startsWith('temp-')) {
          await apiClient.post(`/api/bills/${billId}/lines`, {
            line_number: line.line_number,
            description: line.description,
            amount: line.amount,
            currency_code: line.currency_code || billFormData.currency_code,
          });
        } else {
          await apiClient.patch(`/api/bills/${billId}/lines/${line.id}`, {
            line_number: line.line_number,
            description: line.description,
            amount: line.amount,
            currency_code: line.currency_code,
          });
        }
      }

      handleCloseBillDialog();
      loadBills();
    } catch (error: any) {
      console.error('Error saving bill:', error);
      toast.error(error.response?.data?.error || 'Failed to save bill');
    }
  };

  const handleDeleteBill = async (bill: Bill) => {
    if (!window.confirm(`Are you sure you want to delete bill ${bill.bill_number}?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/bills/${bill.id}`);
      toast.success('Bill deleted successfully');
      loadBills();
    } catch (error: any) {
      console.error('Error deleting bill:', error);
      toast.error(error.response?.data?.error || 'Failed to delete bill');
    }
  };

  const handleViewBill = async (bill: Bill) => {
    const fullBill = await loadBillDetails(bill.id);
    if (fullBill) {
      setViewingBill(fullBill);
      await loadBillLines(bill.id);
      setOpenViewDialog(true);
    }
  };

  const handlePrintBill = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = ['Bill Number', 'Company', 'Issue Date', 'Due Date', 'Amount', 'Currency', 'Status'];
    const rows = bills.map(bill => [
      bill.bill_number,
      bill.companies?.name || 'N/A',
      bill.issue_date,
      bill.due_date || 'N/A',
      bill.amount.toString(),
      bill.currency_code || 'N/A',
      bill.status,
    ]);
    exportToCSV(headers, rows, 'bills');
  };

  const handleExportExcel = () => {
    const headers = ['Bill Number', 'Company', 'Issue Date', 'Due Date', 'Amount', 'Currency', 'Status'];
    const rows = bills.map(bill => [
      bill.bill_number,
      bill.companies?.name || 'N/A',
      bill.issue_date,
      bill.due_date || 'N/A',
      bill.amount.toString(),
      bill.currency_code || 'N/A',
      bill.status,
    ]);
    exportToExcel(headers, rows, 'bills');
  };

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Bills
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleExportCSV}
            sx={{ mr: 1 }}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleExportExcel}
            sx={{ mr: 1 }}
          >
            Export Excel
          </Button>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenBillDialog()}
            >
              Add Bill
            </Button>
          )}
        </Box>
      </Box>

      {/*Filters*/}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <MenuItem value="">All Statuses</MenuItem>
                {BILL_STATUSES.map(status => (
                  <MenuItem key={status.value} value={status.value}>{status.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Company</InputLabel>
              <Select
                value={filters.company_id}
                label="Company"
                onChange={(e) => setFilters({ ...filters, company_id: e.target.value })}
              >
                <MenuItem value="">All Companies</MenuItem>
                {companies.map(company => (
                  <MenuItem key={company.id} value={company.id}>{company.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Shipment</InputLabel>
              <Select
                value={filters.shipment_id}
                label="Shipment"
                onChange={(e) => setFilters({ ...filters, shipment_id: e.target.value })}
              >
                <MenuItem value="">All Shipments</MenuItem>
                {shipments.map(shipment => (
                  <MenuItem key={shipment.id} value={shipment.id}>{shipment.shipment_number}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/*Bills Table*/}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Bill Number</TableCell>
              <TableCell>Company</TableCell>
              <TableCell>Issue Date</TableCell>
              <TableCell>Due Date</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : bills.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No bills found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              bills.map((bill) => (
                <TableRow key={bill.id}>
                  <TableCell>{bill.bill_number}</TableCell>
                  <TableCell>{bill.companies?.name || 'N/A'}</TableCell>
                  <TableCell>{formatDate(bill.issue_date)}</TableCell>
                  <TableCell>{formatDate(bill.due_date)}</TableCell>
                  <TableCell>
                    {formatCurrency(bill.amount, bill.currency_code || 'USD')}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={BILL_STATUSES.find(s => s.value === bill.status)?.label || bill.status}
                      size="small"
                      color={
                        bill.status === 'paid' ? 'success' :
                        bill.status === 'cancelled' ? 'error' :
                        bill.status === 'partial' ? 'warning' :
                        'default'
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      onClick={() => handleViewBill(bill)}
                      title="View/Print"
                    >
                      <ViewIcon fontSize="small" />
                    </IconButton>
                    {canEdit && (
                      <>
                        <IconButton
                          size="small"
                          onClick={() => handleOpenBillDialog(bill)}
                          title="Edit"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteBill(bill)}
                          color="error"
                          title="Delete"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/*Bill Dialog*/}
      <Dialog open={openBillDialog} onClose={handleCloseBillDialog} maxWidth="md" fullWidth>
        <DialogTitle>{editingBill ? 'Edit Bill' : 'Add Bill'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth required>
                <InputLabel>Company *</InputLabel>
                <Select
                  value={billFormData.company_id}
                  label="Company *"
                  onChange={(e) => setBillFormData({ ...billFormData, company_id: e.target.value })}
                >
                  {companies.map(company => (
                    <MenuItem key={company.id} value={company.id}>{company.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Shipment</InputLabel>
                <Select
                  value={billFormData.shipment_id}
                  label="Shipment"
                  onChange={(e) => setBillFormData({ ...billFormData, shipment_id: e.target.value })}
                >
                  <MenuItem value="">None</MenuItem>
                  {shipments.map(shipment => (
                    <MenuItem key={shipment.id} value={shipment.id}>{shipment.shipment_number}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Issue Date *"
                type="date"
                value={billFormData.issue_date}
                onChange={(e) => setBillFormData({ ...billFormData, issue_date: e.target.value })}
                required
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Due Date"
                type="date"
                value={billFormData.due_date}
                onChange={(e) => setBillFormData({ ...billFormData, due_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Amount *"
                type="number"
                value={billFormData.amount}
                onChange={(e) => setBillFormData({ ...billFormData, amount: parseFloat(e.target.value) || 0 })}
                required
                inputProps={{ step: 0.01, min: 0 }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Currency</InputLabel>
                <Select
                  value={billFormData.currency_code}
                  label="Currency"
                  onChange={(e) => setBillFormData({ ...billFormData, currency_code: e.target.value as CurrencyCode })}
                >
                  {CURRENCIES.map((currency: { value: CurrencyCode; label: string }) => (
                    <MenuItem key={currency.value} value={currency.value}>{currency.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={billFormData.status}
                  label="Status"
                  onChange={(e) => setBillFormData({ ...billFormData, status: e.target.value as any })}
                >
                  {BILL_STATUSES.map(status => (
                    <MenuItem key={status.value} value={status.value}>{status.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Notes"
                value={billFormData.notes}
                onChange={(e) => setBillFormData({ ...billFormData, notes: e.target.value })}
                multiline
                rows={3}
              />
            </Grid>
            {openBillDialog && (
              <>
                <Grid item xs={12}>
                  <Divider sx={{ my: 2 }} />
                  <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                    <Typography variant="h6">Bill Lines</Typography>
                    {canEdit && (
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<AddIcon />}
                        onClick={handleAddBillLine}
                      >
                        Add Line
                      </Button>
                    )}
                  </Box>
                </Grid>
                <Grid item xs={12}>
                  {loadingBillLines ? (
                    <CircularProgress size={24} />
                  ) : billLines.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                      No bill lines. Click "Add Line" to add items.
                    </Typography>
                  ) : (
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Line #</TableCell>
                            <TableCell>Description</TableCell>
                            <TableCell>Amount</TableCell>
                            <TableCell>Currency</TableCell>
                            <TableCell>Actions</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {billLines.map((line) => (
                            <TableRow key={line.id}>
                              <TableCell>
                                <TextField
                                  size="small"
                                  type="number"
                                  value={line.line_number}
                                  onChange={(e) => handleUpdateBillLine(line.id, { 
                                    line_number: parseInt(e.target.value) || 1 
                                  })}
                                  inputProps={{ min: 1, style: { width: '60px' } }}
                                  disabled={!canEdit}
                                />
                              </TableCell>
                              <TableCell>
                                <TextField
                                  size="small"
                                  fullWidth
                                  value={line.description}
                                  onChange={(e) => handleUpdateBillLine(line.id, { 
                                    description: e.target.value 
                                  })}
                                  disabled={!canEdit}
                                />
                              </TableCell>
                              <TableCell>
                                <TextField
                                  size="small"
                                  type="number"
                                  value={line.amount}
                                  onChange={(e) => handleUpdateBillLine(line.id, { 
                                    amount: parseFloat(e.target.value) || 0 
                                  })}
                                  inputProps={{ step: 0.01, min: 0, style: { width: '100px' } }}
                                  disabled={!canEdit}
                                />
                              </TableCell>
                              <TableCell>
                                <FormControl size="small" sx={{ minWidth: 100 }}>
                                  <Select
                                    value={line.currency_code || 'USD'}
                                    onChange={(e) => handleUpdateBillLine(line.id, { 
                                      currency_code: e.target.value as CurrencyCode 
                                    })}
                                    disabled={!canEdit}
                                  >
                                    {CURRENCIES.map((currency: { value: CurrencyCode; label: string }) => (
                                      <MenuItem key={currency.value} value={currency.value}>
                                        {currency.value}
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>
                              </TableCell>
                              <TableCell>
                                {canEdit && (
                                  <>
                                    {!line.id.startsWith('temp-') && (
                                      <IconButton
                                        size="small"
                                        onClick={() => handleSaveBillLine(line)}
                                        title="Save"
                                      >
                                        <EditIcon fontSize="small" />
                                      </IconButton>
                                    )}
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() => handleDeleteBillLine(line.id)}
                                      title="Delete"
                                    >
                                      <DeleteIcon fontSize="small" />
                                    </IconButton>
                                  </>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </Grid>
              </>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseBillDialog}>Cancel</Button>
          <Button
            onClick={handleSubmitBill}
            variant="contained"
            disabled={!billFormData.company_id || !billFormData.issue_date || !billFormData.amount}
          >
            {editingBill ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/*Bill View/Print Dialog*/}
      <Dialog open={openViewDialog} onClose={() => setOpenViewDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">Bill {viewingBill?.bill_number}</Typography>
            <Button
              variant="contained"
              startIcon={<PrintIcon />}
              onClick={handlePrintBill}
            >
              Print
            </Button>
          </Box>
        </DialogTitle>
        <DialogContent>
          {viewingBill && (
            <Paper sx={{ p: 4 }} id="bill-print">
              <Box mb={3}>
                <Typography variant="h5" gutterBottom>
                  BILL
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Bill Number: {viewingBill.bill_number}
                </Typography>
              </Box>

              <Divider sx={{ my: 3 }} />

              <Grid container spacing={2} mb={3}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                    Bill To:
                  </Typography>
                  <Typography variant="body1" fontWeight="bold">
                    {viewingBill.companies?.name || 'N/A'}
                  </Typography>
                  {viewingBill.companies?.address && (
                    <Typography variant="body2">
                      {viewingBill.companies.address}
                    </Typography>
                  )}
                  {viewingBill.companies?.city && viewingBill.companies?.country && (
                    <Typography variant="body2">
                      {viewingBill.companies.city}, {viewingBill.companies.country}
                    </Typography>
                  )}
                  {viewingBill.companies?.phone && (
                    <Typography variant="body2">
                      Phone: {viewingBill.companies.phone}
                    </Typography>
                  )}
                  {viewingBill.companies?.email && (
                    <Typography variant="body2">
                      Email: {viewingBill.companies.email}
                    </Typography>
                  )}
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                    Bill Details:
                  </Typography>
                  <Typography variant="body2">
                    Issue Date: {formatDate(viewingBill.issue_date)}
                  </Typography>
                  {viewingBill.due_date && (
                    <Typography variant="body2">
                      Due Date: {formatDate(viewingBill.due_date)}
                    </Typography>
                  )}
                  {viewingBill.shipments && (
                    <Typography variant="body2">
                      Shipment: {viewingBill.shipments.shipment_number}
                    </Typography>
                  )}
                  <Typography variant="body2">
                    Status: {BILL_STATUSES.find(s => s.value === viewingBill.status)?.label || viewingBill.status}
                  </Typography>
                </Grid>
              </Grid>

              <Divider sx={{ my: 3 }} />

              {billLines.length > 0 ? (
                <>
                  <Box mb={3}>
                    <Typography variant="h6" gutterBottom>
                      Line Items
                    </Typography>
                    <TableContainer component={Paper} variant="outlined">
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Line #</TableCell>
                            <TableCell>Description</TableCell>
                            <TableCell align="right">Amount</TableCell>
                            <TableCell>Currency</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {billLines.map((line) => (
                            <TableRow key={line.id}>
                              <TableCell>{line.line_number}</TableCell>
                              <TableCell>{line.description}</TableCell>
                              <TableCell align="right">
                                {formatCurrency(line.amount, line.currency_code || 'USD')}
                              </TableCell>
                              <TableCell>{line.currency_code || 'USD'}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                  <Divider sx={{ my: 3 }} />
                </>
              ) : null}

              <Box mb={3}>
                <Typography variant="h6" gutterBottom>
                  Amount Due
                </Typography>
                <Typography variant="h4" fontWeight="bold">
                  {formatCurrency(viewingBill.amount, viewingBill.currency_code || 'USD')}
                </Typography>
                {viewingBill.amount_reporting_currency && (
                  <Typography variant="body2" color="text.secondary">
                    (USD {formatCurrency(viewingBill.amount_reporting_currency, 'USD')})
                  </Typography>
                )}
              </Box>

              {viewingBill.notes && (
                <>
                  <Divider sx={{ my: 3 }} />
                  <Box>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                      Notes:
                    </Typography>
                    <Typography variant="body2">
                      {viewingBill.notes}
                    </Typography>
                  </Box>
                </>
              )}
            </Paper>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenViewDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default BillsPage;
