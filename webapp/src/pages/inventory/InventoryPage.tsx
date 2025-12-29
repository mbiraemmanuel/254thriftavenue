import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Button,
  Chip,
  CircularProgress,
  Grid,
  IconButton,
  TablePagination,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
} from '@mui/material';
import {
  Search as SearchIcon,
  GetApp as ExportIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { Bale, BaleStatus, BaleGrade } from '../../types/bale';
import { SKU_CATEGORIES, SKU_GRADES } from '../../types/sku';
import { useAuth } from '../../contexts/AuthContext';
import { exportToCSV, exportToExcel } from '../../utils/export';
import toast from 'react-hot-toast';

const BALE_STATUSES: { value: BaleStatus; label: string }[] = [
  { value: 'in_stock', label: 'In Stock' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'sold', label: 'Sold' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'lost', label: 'Lost' },
  { value: 'in_transit', label: 'In Transit' },
];

const InventoryPage: React.FC = () => {
  const { profile } = useAuth();
  const [bales, setBales] = useState<Bale[]>([]);
  const [loading, setLoading] = useState(true);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [skus, setSkus] = useState<any[]>([]);
  const [containers, setContainers] = useState<any[]>([]);
  
  //Filters
  const [filters, setFilters] = useState({
    warehouse_id: '',
    sku_id: '',
    category: '',
    grade: '',
    status: '',
    container_id: '',
    search: '',
  });

  //Pagination
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [total, setTotal] = useState(0);

  //Status update dialog
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [selectedBale, setSelectedBale] = useState<Bale | null>(null);
  const [newStatus, setNewStatus] = useState<BaleStatus>('in_stock');

  useEffect(() => {
    loadWarehouses();
    loadSKUs();
    loadContainers();
  }, []);

  useEffect(() => {
    loadBales();
  }, [filters, page, pageSize]);

  const loadWarehouses = async () => {
    try {
      const response = await apiClient.get('/api/warehouses');
      setWarehouses(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading warehouses:', error);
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

  const loadContainers = async () => {
    try {
      const response = await apiClient.get('/api/containers');
      setContainers(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading containers:', error);
    }
  };

  const loadBales = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      if (filters.warehouse_id) params.append('warehouse_id', filters.warehouse_id);
      if (filters.sku_id) params.append('sku_id', filters.sku_id);
      if (filters.category) params.append('category', filters.category);
      if (filters.grade) params.append('grade', filters.grade);
      if (filters.status) params.append('status', filters.status);
      if (filters.container_id) params.append('container_id', filters.container_id);
      if (filters.search) params.append('search', filters.search);
      params.append('page', (page + 1).toString());
      params.append('pageSize', pageSize.toString());

      const response = await apiClient.get(`/api/inventory/bales?${params.toString()}`);
      setBales(response.data.data || []);
      setTotal(response.data.total || 0);
    } catch (error: any) {
      console.error('Error loading bales:', error);
      toast.error('Failed to load inventory');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field: string, value: string) => {
    setFilters(prev => ({ ...prev, [field]: value }));
    setPage(0); //Reset to first page when filter changes
  };

  const handleStatusUpdate = async () => {
    if (!selectedBale) return;

    try {
      await apiClient.patch(`/api/inventory/bales/${selectedBale.id}/status`, {
        status: newStatus,
      });
      toast.success('Bale status updated');
      setStatusDialogOpen(false);
      setSelectedBale(null);
      loadBales();
    } catch (error: any) {
      console.error('Error updating bale status:', error);
      toast.error('Failed to update bale status');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Bale Code', 'SKU', 'Category', 'Grade', 'Warehouse', 'Status', 'Weight (kg)', 'Purchase Price'];
    const rows = bales.map(bale => [
      bale.bale_code,
      bale.skus?.sku_code || 'N/A',
      bale.skus?.category || 'N/A',
      bale.grade || 'N/A',
      bale.warehouses?.name || 'N/A',
      bale.status,
      bale.bale_weight_kg?.toString() || 'N/A',
      bale.purchase_price_amount ? `${bale.purchase_price_amount} ${bale.purchase_price_currency || ''}` : 'N/A',
    ]);
    exportToCSV(headers, rows, 'inventory-bales');
  };

  const handleExportExcel = () => {
    const headers = ['Bale Code', 'SKU', 'Category', 'Grade', 'Warehouse', 'Status', 'Weight (kg)', 'Purchase Price'];
    const rows = bales.map(bale => [
      bale.bale_code,
      bale.skus?.sku_code || 'N/A',
      bale.skus?.category || 'N/A',
      bale.grade || 'N/A',
      bale.warehouses?.name || 'N/A',
      bale.status,
      bale.bale_weight_kg?.toString() || 'N/A',
      bale.purchase_price_amount ? `${bale.purchase_price_amount} ${bale.purchase_price_currency || ''}` : 'N/A',
    ]);
    exportToExcel(headers, rows, 'inventory-bales');
  };

  const canEditStatus = profile?.role === 'Administrator' || profile?.role === 'Manager' || profile?.role === 'Warehouse Staff';

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Inventory
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<ExportIcon />}
            onClick={handleExportCSV}
            sx={{ mr: 1 }}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<ExportIcon />}
            onClick={handleExportExcel}
          >
            Export Excel
          </Button>
        </Box>
      </Box>

      {/*Filters*/}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <TextField
              fullWidth
              label="Search Bale Code"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
              InputProps={{
                startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
              }}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Warehouse</InputLabel>
              <Select
                value={filters.warehouse_id}
                label="Warehouse"
                onChange={(e) => handleFilterChange('warehouse_id', e.target.value)}
              >
                <MenuItem value="">All Warehouses</MenuItem>
                {warehouses.map(wh => (
                  <MenuItem key={wh.id} value={wh.id}>{wh.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>SKU</InputLabel>
              <Select
                value={filters.sku_id}
                label="SKU"
                onChange={(e) => handleFilterChange('sku_id', e.target.value)}
              >
                <MenuItem value="">All SKUs</MenuItem>
                {skus.map(sku => (
                  <MenuItem key={sku.id} value={sku.id}>{sku.sku_code} - {sku.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Category</InputLabel>
              <Select
                value={filters.category}
                label="Category"
                onChange={(e) => handleFilterChange('category', e.target.value)}
              >
                <MenuItem value="">All Categories</MenuItem>
                {SKU_CATEGORIES.map(cat => (
                  <MenuItem key={cat.value} value={cat.value}>{cat.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Grade</InputLabel>
              <Select
                value={filters.grade}
                label="Grade"
                onChange={(e) => handleFilterChange('grade', e.target.value)}
              >
                <MenuItem value="">All Grades</MenuItem>
                {SKU_GRADES.map(grade => (
                  <MenuItem key={grade.value} value={grade.value}>{grade.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <MenuItem value="">All Statuses</MenuItem>
                {BALE_STATUSES.map(status => (
                  <MenuItem key={status.value} value={status.value}>{status.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Container</InputLabel>
              <Select
                value={filters.container_id}
                label="Container"
                onChange={(e) => handleFilterChange('container_id', e.target.value)}
              >
                <MenuItem value="">All Containers</MenuItem>
                {containers.map(container => (
                  <MenuItem key={container.id} value={container.id}>{container.container_code}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/*Table*/}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Bale Code</TableCell>
              <TableCell>SKU</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Grade</TableCell>
              <TableCell>Warehouse</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Weight (kg)</TableCell>
              <TableCell>Purchase Price</TableCell>
              {canEditStatus && <TableCell>Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={canEditStatus ? 9 : 8} align="center">
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : bales.length === 0 ? (
              <TableRow>
                <TableCell colSpan={canEditStatus ? 9 : 8} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No bales found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              bales.map((bale) => (
                <TableRow key={bale.id}>
                  <TableCell>{bale.bale_code}</TableCell>
                  <TableCell>
                    {bale.skus?.sku_code || 'N/A'}
                    {bale.skus?.name && (
                      <Typography variant="caption" display="block" color="text.secondary">
                        {bale.skus.name}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{bale.skus?.category || 'N/A'}</TableCell>
                  <TableCell>
                    {bale.grade ? (
                      <Chip label={bale.grade} size="small" />
                    ) : (
                      'N/A'
                    )}
                  </TableCell>
                  <TableCell>{bale.warehouses?.name || 'N/A'}</TableCell>
                  <TableCell>
                    <Chip
                      label={BALE_STATUSES.find(s => s.value === bale.status)?.label || bale.status}
                      size="small"
                      color={
                        bale.status === 'in_stock' ? 'success' :
                        bale.status === 'sold' ? 'default' :
                        bale.status === 'damaged' || bale.status === 'lost' ? 'error' :
                        'warning'
                      }
                    />
                  </TableCell>
                  <TableCell>{bale.bale_weight_kg?.toString() || 'N/A'}</TableCell>
                  <TableCell>
                    {bale.purchase_price_amount
                      ? `${bale.purchase_price_amount} ${bale.purchase_price_currency || ''}`
                      : 'N/A'}
                  </TableCell>
                  {canEditStatus && (
                    <TableCell>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setSelectedBale(bale);
                          setNewStatus(bale.status);
                          setStatusDialogOpen(true);
                        }}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(e) => {
            setPageSize(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50, 100]}
        />
      </TableContainer>

      {/*Status Update Dialog*/}
      <Dialog open={statusDialogOpen} onClose={() => setStatusDialogOpen(false)}>
        <DialogTitle>Update Bale Status</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Updating status for: <strong>{selectedBale?.bale_code}</strong>
          </Alert>
          <FormControl fullWidth>
            <InputLabel>New Status</InputLabel>
            <Select
              value={newStatus}
              label="New Status"
              onChange={(e) => setNewStatus(e.target.value as BaleStatus)}
            >
              {BALE_STATUSES.map(status => (
                <MenuItem key={status.value} value={status.value}>{status.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStatusDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleStatusUpdate} variant="contained">Update</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default InventoryPage;
