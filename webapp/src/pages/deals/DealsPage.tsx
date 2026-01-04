import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  Alert,
  FormControl,
  InputLabel,
  Select,
  Grid,
  Divider,
  Tabs,
  Tab,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import {
  Deal,
  DealLine,
  CreateDealRequest,
  UpdateDealRequest,
  CreateDealLineRequest,
  DEAL_TYPES,
  DEAL_STAGES,
  DEAL_LINE_STATUSES,
} from '../../types/deal';
import { Company } from '../../types/company';
import { SKU } from '../../types/sku';
import { CurrencyCode, CURRENCIES } from '../../types/fx';
import { exportToCSV, exportToExcel } from '../../utils/export';
import toast from 'react-hot-toast';

const DealsPage: React.FC = () => {
  const { profile } = useAuth();
  const [searchParams] = useSearchParams();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDealDialog, setOpenDealDialog] = useState(false);
  const [openDealLineDialog, setOpenDealLineDialog] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [editingDealLine, setEditingDealLine] = useState<DealLine | null>(null);
  const [tabValue, setTabValue] = useState(0);
  
  // Get deal_type from URL params, default to empty (show all)
  const urlDealType = searchParams.get('type') || '';
  const [filters, setFilters] = useState({
    deal_type: urlDealType,
    stage: '',
    company_id: '',
  });

  const [dealFormData, setDealFormData] = useState<CreateDealRequest>({
    title: '',
    company_id: '',
    deal_type: (urlDealType as 'purchase' | 'sale') || 'purchase',
    stage: 'planned',
    expected_close_date: '',
    close_date: '',
    currency_code: 'USD',
    amount: undefined,
    source: '',
    notes: '',
  });

  const [dealLineFormData, setDealLineFormData] = useState<CreateDealLineRequest>({
    sku_id: '',
    warehouse_id: '',
    quantity: 1,
    unit_price_amount: undefined,
    unit_price_currency: 'USD',
    status: 'open',
    planned_bale_weight_kg: undefined,
  });

  const canEdit = profile?.role === 'Administrator' || profile?.role === 'Manager';

  useEffect(() => {
    loadCompanies();
    loadSKUs();
    loadWarehouses();
  }, []);

  useEffect(() => {
    loadDeals();
  }, [filters]);

  const loadCompanies = async () => {
    try {
      const response = await apiClient.get('/api/companies');
      setCompanies(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading companies:', error);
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

  const loadWarehouses = async () => {
    try {
      const response = await apiClient.get('/api/warehouses');
      setWarehouses(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading warehouses:', error);
    }
  };

  const loadDeals = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.deal_type) params.append('deal_type', filters.deal_type);
      if (filters.stage) params.append('stage', filters.stage);
      if (filters.company_id) params.append('company_id', filters.company_id);

      const response = await apiClient.get(`/api/deals?${params.toString()}`);
      setDeals(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading deals:', error);
      toast.error('Failed to load deals');
    } finally {
      setLoading(false);
    }
  };

  const loadDealDetails = async (dealId: string) => {
    try {
      const response = await apiClient.get(`/api/deals/${dealId}`);
      return response.data.data;
    } catch (error: any) {
      console.error('Error loading deal details:', error);
      toast.error('Failed to load deal details');
      return null;
    }
  };

  const handleOpenDealDialog = async (deal?: Deal) => {
    if (deal) {
      const fullDeal = await loadDealDetails(deal.id);
      setEditingDeal(fullDeal || deal);
      setDealFormData({
        title: deal.title,
        company_id: deal.company_id,
        deal_type: deal.deal_type,
        stage: deal.stage,
        expected_close_date: deal.expected_close_date || '',
        close_date: deal.close_date || '',
        currency_code: deal.currency_code || 'USD',
        amount: deal.amount || undefined,
        source: deal.source || '',
        notes: deal.notes || '',
      });
    } else {
      setEditingDeal(null);
      setDealFormData({
        title: '',
        company_id: '',
        deal_type: 'purchase',
        stage: 'planned',
        expected_close_date: '',
        close_date: '',
        currency_code: 'USD',
        amount: undefined,
        source: '',
        notes: '',
      });
    }
    setOpenDealDialog(true);
  };

  const handleCloseDealDialog = () => {
    setOpenDealDialog(false);
    setEditingDeal(null);
  };

  const handleSubmitDeal = async () => {
    try {
      if (editingDeal) {
        await apiClient.patch(`/api/deals/${editingDeal.id}`, dealFormData);
        toast.success('Deal updated successfully');
      } else {
        await apiClient.post('/api/deals', dealFormData);
        toast.success('Deal created successfully');
      }
      handleCloseDealDialog();
      loadDeals();
    } catch (error: any) {
      console.error('Error saving deal:', error);
      toast.error(error.response?.data?.error || 'Failed to save deal');
    }
  };

  const handleDeleteDeal = async (deal: Deal) => {
    if (!window.confirm(`Are you sure you want to delete deal ${deal.deal_number}?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/deals/${deal.id}`);
      toast.success('Deal deleted successfully');
      loadDeals();
    } catch (error: any) {
      console.error('Error deleting deal:', error);
      toast.error(error.response?.data?.error || 'Failed to delete deal');
    }
  };

  const handleViewDeal = async (deal: Deal) => {
    const fullDeal = await loadDealDetails(deal.id);
    if (fullDeal) {
      setSelectedDeal(fullDeal);
      setTabValue(0);
    }
  };

  const handleOpenDealLineDialog = (dealLine?: DealLine) => {
    if (dealLine) {
      setEditingDealLine(dealLine);
      setDealLineFormData({
        sku_id: dealLine.sku_id,
        warehouse_id: dealLine.warehouse_id || '',
        quantity: dealLine.quantity,
        unit_price_amount: dealLine.unit_price_amount || undefined,
        unit_price_currency: dealLine.unit_price_currency || 'USD',
        status: dealLine.status,
        planned_bale_weight_kg: dealLine.planned_bale_weight_kg || undefined,
      });
    } else {
      setEditingDealLine(null);
      setDealLineFormData({
        sku_id: '',
        warehouse_id: '',
        quantity: 1,
        unit_price_amount: undefined,
        unit_price_currency: 'USD',
        status: 'open',
        planned_bale_weight_kg: undefined,
      });
    }
    setOpenDealLineDialog(true);
  };

  const handleCloseDealLineDialog = () => {
    setOpenDealLineDialog(false);
    setEditingDealLine(null);
  };

  const handleSubmitDealLine = async () => {
    if (!selectedDeal) return;

    try {
      if (editingDealLine) {
        await apiClient.patch(
          `/api/deals/${selectedDeal.id}/lines/${editingDealLine.id}`,
          dealLineFormData
        );
        toast.success('Deal line updated successfully');
      } else {
        await apiClient.post(`/api/deals/${selectedDeal.id}/lines`, dealLineFormData);
        toast.success('Deal line added successfully');
      }
      handleCloseDealLineDialog();
      const updatedDeal = await loadDealDetails(selectedDeal.id);
      if (updatedDeal) {
        setSelectedDeal(updatedDeal);
      }
    } catch (error: any) {
      console.error('Error saving deal line:', error);
      toast.error(error.response?.data?.error || 'Failed to save deal line');
    }
  };

  const handleDeleteDealLine = async (dealLine: DealLine) => {
    if (!selectedDeal) return;
    if (!window.confirm(`Are you sure you want to delete this deal line?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/deals/${selectedDeal.id}/lines/${dealLine.id}`);
      toast.success('Deal line deleted successfully');
      const updatedDeal = await loadDealDetails(selectedDeal.id);
      if (updatedDeal) {
        setSelectedDeal(updatedDeal);
      }
    } catch (error: any) {
      console.error('Error deleting deal line:', error);
      toast.error(error.response?.data?.error || 'Failed to delete deal line');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Deal Number', 'Title', 'Company', 'Type', 'Stage', 'Amount', 'Currency', 'Close Date'];
    const rows = deals.map(deal => [
      deal.deal_number,
      deal.title,
      deal.companies?.name || 'N/A',
      deal.deal_type,
      deal.stage,
      deal.amount?.toString() || 'N/A',
      deal.currency_code || 'N/A',
      deal.close_date || 'N/A',
    ]);
    exportToCSV(headers, rows, 'deals');
  };

  const handleExportExcel = () => {
    const headers = ['Deal Number', 'Title', 'Company', 'Type', 'Stage', 'Amount', 'Currency', 'Close Date'];
    const rows = deals.map(deal => [
      deal.deal_number,
      deal.title,
      deal.companies?.name || 'N/A',
      deal.deal_type,
      deal.stage,
      deal.amount?.toString() || 'N/A',
      deal.currency_code || 'N/A',
      deal.close_date || 'N/A',
    ]);
    exportToExcel(headers, rows, 'deals');
  };

  //Format currency
  const formatCurrency = (amount: number | null | undefined, currency: string = 'USD') => {
    if (!amount) return 'N/A';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  //Format date
  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (selectedDeal) {
    return (
      <Box>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Box>
            <Typography variant="h4" component="h1">
              {selectedDeal.deal_number}
            </Typography>
            <Typography variant="subtitle1" color="text.secondary">
              {selectedDeal.title}
            </Typography>
          </Box>
          <Box>
            <Button
              variant="outlined"
              onClick={() => setSelectedDeal(null)}
              sx={{ mr: 1 }}
            >
              Back to List
            </Button>
            {canEdit && (
              <Button
                variant="contained"
                startIcon={<EditIcon />}
                onClick={() => {
                  setSelectedDeal(null);
                  handleOpenDealDialog(selectedDeal);
                }}
              >
                Edit Deal
              </Button>
            )}
          </Box>
        </Box>

        <Paper sx={{ p: 3, mb: 3 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Company</Typography>
              <Typography variant="body1" gutterBottom>
                {selectedDeal.companies?.name || 'N/A'}
              </Typography>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Deal Type</Typography>
              <Chip
                label={DEAL_TYPES.find(t => t.value === selectedDeal.deal_type)?.label || selectedDeal.deal_type}
                size="small"
                color={selectedDeal.deal_type === 'purchase' ? 'primary' : 'success'}
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Stage</Typography>
              <Chip
                label={DEAL_STAGES.find(s => s.value === selectedDeal.stage)?.label || selectedDeal.stage}
                size="small"
                color={
                  selectedDeal.stage === 'won' ? 'success' :
                  selectedDeal.stage === 'lost' ? 'error' :
                  'default'
                }
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Amount</Typography>
              <Typography variant="body1">
                {formatCurrency(selectedDeal.amount, selectedDeal.currency_code || 'USD')}
              </Typography>
            </Grid>
            {selectedDeal.expected_close_date && (
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">Expected Close Date</Typography>
                <Typography variant="body1">{formatDate(selectedDeal.expected_close_date)}</Typography>
              </Grid>
            )}
            {selectedDeal.close_date && (
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">Close Date</Typography>
                <Typography variant="body1">{formatDate(selectedDeal.close_date)}</Typography>
              </Grid>
            )}
            {selectedDeal.notes && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" color="text.secondary">Notes</Typography>
                <Typography variant="body1">{selectedDeal.notes}</Typography>
              </Grid>
            )}
          </Grid>
        </Paper>

        <Paper>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)}>
              <Tab label="Deal Lines" />
            </Tabs>
          </Box>
          <Box sx={{ p: 3 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Deal Lines</Typography>
              {canEdit && (
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => handleOpenDealLineDialog()}
                >
                  Add Deal Line
                </Button>
              )}
            </Box>
            {selectedDeal.deal_lines && selectedDeal.deal_lines.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>SKU</TableCell>
                      <TableCell>Warehouse</TableCell>
                      <TableCell>Quantity</TableCell>
                      <TableCell>Planned Weight (kg)</TableCell>
                      <TableCell>Unit Price</TableCell>
                      <TableCell>Line Total</TableCell>
                      <TableCell>Status</TableCell>
                      {canEdit && <TableCell>Actions</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedDeal.deal_lines.map((line) => (
                      <TableRow key={line.id}>
                        <TableCell>
                          {line.skus?.sku_code || 'N/A'}
                          {line.skus?.name && (
                            <Typography variant="caption" display="block" color="text.secondary">
                              {line.skus.name}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{line.warehouses?.name || 'N/A'}</TableCell>
                        <TableCell>{line.quantity}</TableCell>
                        <TableCell>
                          {line.planned_bale_weight_kg ? `${line.planned_bale_weight_kg} kg` : 'N/A'}
                        </TableCell>
                        <TableCell>
                          {formatCurrency(line.unit_price_amount, line.unit_price_currency || 'USD')}
                        </TableCell>
                        <TableCell>
                          {formatCurrency(line.line_total_amount, line.unit_price_currency || 'USD')}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={DEAL_LINE_STATUSES.find(s => s.value === line.status)?.label || line.status}
                            size="small"
                            color={
                              line.status === 'fulfilled' ? 'success' :
                              line.status === 'cancelled' ? 'error' :
                              'default'
                            }
                          />
                        </TableCell>
                        {canEdit && (
                          <TableCell>
                            <IconButton
                              size="small"
                              onClick={() => handleOpenDealLineDialog(line)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleDeleteDealLine(line)}
                              color="error"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No deal lines found. {canEdit && 'Add a deal line to get started.'}
              </Typography>
            )}
          </Box>
        </Paper>

        {/*Deal Line Dialog*/}
        <Dialog open={openDealLineDialog} onClose={handleCloseDealLineDialog} maxWidth="sm" fullWidth>
          <DialogTitle>{editingDealLine ? 'Edit Deal Line' : 'Add Deal Line'}</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <FormControl fullWidth required>
                  <InputLabel>SKU *</InputLabel>
                  <Select
                    value={dealLineFormData.sku_id}
                    label="SKU *"
                    onChange={(e) => setDealLineFormData({ ...dealLineFormData, sku_id: e.target.value })}
                  >
                    {skus.map(sku => (
                      <MenuItem key={sku.id} value={sku.id}>{sku.sku_code} - {sku.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Warehouse</InputLabel>
                  <Select
                    value={dealLineFormData.warehouse_id}
                    label="Warehouse"
                    onChange={(e) => setDealLineFormData({ ...dealLineFormData, warehouse_id: e.target.value })}
                  >
                    <MenuItem value="">None</MenuItem>
                    {warehouses.map(wh => (
                      <MenuItem key={wh.id} value={wh.id}>{wh.name}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Quantity *"
                  type="number"
                  value={dealLineFormData.quantity}
                  onChange={(e) => setDealLineFormData({ ...dealLineFormData, quantity: parseInt(e.target.value) || 1 })}
                  required
                  inputProps={{ min: 1 }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Unit Price"
                  type="number"
                  value={dealLineFormData.unit_price_amount || ''}
                  onChange={(e) => setDealLineFormData({ ...dealLineFormData, unit_price_amount: e.target.value ? parseFloat(e.target.value) : undefined })}
                  inputProps={{ step: 0.01, min: 0 }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth>
                  <InputLabel>Currency</InputLabel>
                  <Select
                    value={dealLineFormData.unit_price_currency}
                    label="Currency"
                    onChange={(e) => setDealLineFormData({ ...dealLineFormData, unit_price_currency: e.target.value as CurrencyCode })}
                  >
                    {CURRENCIES.map((currency: { value: CurrencyCode; label: string }) => (
                      <MenuItem key={currency.value} value={currency.value}>{currency.label}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Planned Bale Weight (kg)"
                  type="number"
                  value={dealLineFormData.planned_bale_weight_kg || ''}
                  onChange={(e) => setDealLineFormData({ ...dealLineFormData, planned_bale_weight_kg: e.target.value ? parseFloat(e.target.value) : undefined })}
                  inputProps={{ step: 0.01, min: 0 }}
                  helperText="Expected weight per bale"
                />
              </Grid>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Status</InputLabel>
                  <Select
                    value={dealLineFormData.status}
                    label="Status"
                    onChange={(e) => setDealLineFormData({ ...dealLineFormData, status: e.target.value as any })}
                  >
                    {DEAL_LINE_STATUSES.map(status => (
                      <MenuItem key={status.value} value={status.value}>{status.label}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDealLineDialog}>Cancel</Button>
            <Button
              onClick={handleSubmitDealLine}
              variant="contained"
              disabled={!dealLineFormData.sku_id || !dealLineFormData.quantity}
            >
              {editingDealLine ? 'Update' : 'Add'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Deals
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
              onClick={() => handleOpenDealDialog()}
            >
              Add Deal
            </Button>
          )}
        </Box>
      </Box>

      {/*Filters*/}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Deal Type</InputLabel>
              <Select
                value={filters.deal_type}
                label="Deal Type"
                onChange={(e) => setFilters({ ...filters, deal_type: e.target.value })}
              >
                <MenuItem value="">All Types</MenuItem>
                {DEAL_TYPES.map(type => (
                  <MenuItem key={type.value} value={type.value}>{type.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Stage</InputLabel>
              <Select
                value={filters.stage}
                label="Stage"
                onChange={(e) => setFilters({ ...filters, stage: e.target.value })}
              >
                <MenuItem value="">All Stages</MenuItem>
                {DEAL_STAGES.map(stage => (
                  <MenuItem key={stage.value} value={stage.value}>{stage.label}</MenuItem>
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
        </Grid>
      </Paper>

      {/*Deals Table*/}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Deal Number</TableCell>
              <TableCell>Title</TableCell>
              <TableCell>Company</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Stage</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell>Close Date</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : deals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No deals found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              deals.map((deal) => (
                <TableRow key={deal.id}>
                  <TableCell>{deal.deal_number}</TableCell>
                  <TableCell>{deal.title}</TableCell>
                  <TableCell>{deal.companies?.name || 'N/A'}</TableCell>
                  <TableCell>
                    <Chip
                      label={DEAL_TYPES.find(t => t.value === deal.deal_type)?.label || deal.deal_type}
                      size="small"
                      color={deal.deal_type === 'purchase' ? 'primary' : 'success'}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={DEAL_STAGES.find(s => s.value === deal.stage)?.label || deal.stage}
                      size="small"
                      color={
                        deal.stage === 'won' ? 'success' :
                        deal.stage === 'lost' ? 'error' :
                        'default'
                      }
                    />
                  </TableCell>
                  <TableCell>
                    {formatCurrency(deal.amount, deal.currency_code || 'USD')}
                  </TableCell>
                  <TableCell>{formatDate(deal.close_date)}</TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      onClick={() => handleViewDeal(deal)}
                      title="View Details"
                    >
                      <ViewIcon fontSize="small" />
                    </IconButton>
                    {canEdit && (
                      <>
                        <IconButton
                          size="small"
                          onClick={() => handleOpenDealDialog(deal)}
                          title="Edit"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteDeal(deal)}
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

      {/*Deal Dialog*/}
      <Dialog open={openDealDialog} onClose={handleCloseDealDialog} maxWidth="md" fullWidth>
        <DialogTitle>{editingDeal ? 'Edit Deal' : 'Add Deal'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Title *"
                value={dealFormData.title}
                onChange={(e) => setDealFormData({ ...dealFormData, title: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth required>
                <InputLabel>Company *</InputLabel>
                <Select
                  value={dealFormData.company_id}
                  label="Company *"
                  onChange={(e) => setDealFormData({ ...dealFormData, company_id: e.target.value })}
                >
                  {companies.map(company => (
                    <MenuItem key={company.id} value={company.id}>{company.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth required>
                <InputLabel>Deal Type *</InputLabel>
                <Select
                  value={dealFormData.deal_type}
                  label="Deal Type *"
                  onChange={(e) => setDealFormData({ ...dealFormData, deal_type: e.target.value as any })}
                >
                  {DEAL_TYPES.map(type => (
                    <MenuItem key={type.value} value={type.value}>{type.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Stage</InputLabel>
                <Select
                  value={dealFormData.stage}
                  label="Stage"
                  onChange={(e) => setDealFormData({ ...dealFormData, stage: e.target.value as any })}
                >
                  {DEAL_STAGES.map(stage => (
                    <MenuItem key={stage.value} value={stage.value}>{stage.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Expected Close Date"
                type="date"
                value={dealFormData.expected_close_date}
                onChange={(e) => setDealFormData({ ...dealFormData, expected_close_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Close Date"
                type="date"
                value={dealFormData.close_date}
                onChange={(e) => setDealFormData({ ...dealFormData, close_date: e.target.value })}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Amount"
                type="number"
                value={dealFormData.amount || ''}
                onChange={(e) => setDealFormData({ ...dealFormData, amount: e.target.value ? parseFloat(e.target.value) : undefined })}
                inputProps={{ step: 0.01, min: 0 }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Currency</InputLabel>
                <Select
                  value={dealFormData.currency_code}
                  label="Currency"
                  onChange={(e) => setDealFormData({ ...dealFormData, currency_code: e.target.value as CurrencyCode })}
                >
                  {CURRENCIES.map((currency: { value: CurrencyCode; label: string }) => (
                    <MenuItem key={currency.value} value={currency.value}>{currency.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Source"
                value={dealFormData.source}
                onChange={(e) => setDealFormData({ ...dealFormData, source: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Notes"
                value={dealFormData.notes}
                onChange={(e) => setDealFormData({ ...dealFormData, notes: e.target.value })}
                multiline
                rows={3}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDealDialog}>Cancel</Button>
          <Button
            onClick={handleSubmitDeal}
            variant="contained"
            disabled={!dealFormData.title || !dealFormData.company_id || !dealFormData.deal_type}
          >
            {editingDeal ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DealsPage;
