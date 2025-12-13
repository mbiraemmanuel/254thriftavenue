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
  Card,
  CardContent,
  Grid,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Visibility as ViewIcon,
  LocalShipping as ContainerIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../services/apiClient';
import { Container, ContainerStatus, CONTAINER_STATUSES, CURRENCIES } from '../../types/container';
import { SKU } from '../../types/sku';
import { SKU_GRADES } from '../../types/sku';
import toast from 'react-hot-toast';

const ContainersPage: React.FC = () => {
  const navigate = useNavigate();
  const [containers, setContainers] = useState<Container[]>([]);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [formData, setFormData] = useState({
    container_code: '',
    supplier_id: '',
    warehouse_id: '',
    eta: '',
    arrival_date: '',
    status: 'planned' as ContainerStatus,
    freight_cost_amount: '',
    freight_cost_currency: 'USD' as const,
    duty_cost_amount: '',
    duty_cost_currency: 'USD' as const,
    clearing_cost_amount: '',
    clearing_cost_currency: 'USD' as const,
    local_transport_cost_amount: '',
    local_transport_cost_currency: 'USD' as const,
  });

  useEffect(() => {
    loadContainers();
    loadSKUs();
  }, []);

  const loadContainers = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/containers');
      setContainers(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading containers:', error);
      toast.error('Failed to load containers');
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

  const handleOpenDialog = () => {
    setFormData({
      container_code: '',
      supplier_id: '',
      warehouse_id: '',
      eta: '',
      arrival_date: '',
      status: 'planned',
      freight_cost_amount: '',
      freight_cost_currency: 'USD',
      duty_cost_amount: '',
      duty_cost_currency: 'USD',
      clearing_cost_amount: '',
      clearing_cost_currency: 'USD',
      local_transport_cost_amount: '',
      local_transport_cost_currency: 'USD',
    });
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleSubmit = async () => {
    try {
      if (!formData.container_code) {
        toast.error('Container code is required');
        return;
      }

      const payload = {
        ...formData,
        supplier_id: formData.supplier_id || undefined,
        warehouse_id: formData.warehouse_id || undefined,
        eta: formData.eta || undefined,
        arrival_date: formData.arrival_date || undefined,
        freight_cost_amount: formData.freight_cost_amount ? parseFloat(formData.freight_cost_amount) : undefined,
        duty_cost_amount: formData.duty_cost_amount ? parseFloat(formData.duty_cost_amount) : undefined,
        clearing_cost_amount: formData.clearing_cost_amount ? parseFloat(formData.clearing_cost_amount) : undefined,
        local_transport_cost_amount: formData.local_transport_cost_amount ? parseFloat(formData.local_transport_cost_amount) : undefined,
      };

      await apiClient.post('/api/containers', payload);
      toast.success('Container created successfully');
      handleCloseDialog();
      loadContainers();
    } catch (error: any) {
      console.error('Error creating container:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to create container');
    }
  };

  const getStatusColor = (status: ContainerStatus) => {
    switch (status) {
      case 'planned':
        return 'default';
      case 'in_transit':
        return 'info';
      case 'receiving':
        return 'warning';
      case 'received':
        return 'success';
      case 'closed':
        return 'secondary';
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
          Containers
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleOpenDialog}
        >
          New Container
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Container Code</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>ETA</TableCell>
              <TableCell>Arrival Date</TableCell>
              <TableCell>Total Landed Cost</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {containers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No containers found. Create your first container to get started.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              containers.map((container) => (
                <TableRow key={container.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight="bold">
                      {container.container_code}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={CONTAINER_STATUSES.find(s => s.value === container.status)?.label || container.status}
                      color={getStatusColor(container.status)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell>{container.eta ? new Date(container.eta).toLocaleDateString() : '-'}</TableCell>
                  <TableCell>{container.arrival_date ? new Date(container.arrival_date).toLocaleDateString() : '-'}</TableCell>
                  <TableCell>
                    {container.total_landed_cost_reporting
                      ? `${container.total_landed_cost_reporting.toLocaleString()} USD`
                      : '-'}
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      onClick={() => navigate(`/containers/${container.id}`)}
                      color="primary"
                    >
                      <ViewIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>New Container</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Container Code"
                  value={formData.container_code}
                  onChange={(e) => setFormData({ ...formData, container_code: e.target.value.toUpperCase() })}
                  required
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Status"
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as ContainerStatus })}
                  select
                  fullWidth
                >
                  {CONTAINER_STATUSES.map((status) => (
                    <MenuItem key={status.value} value={status.value}>
                      {status.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="ETA"
                  type="date"
                  value={formData.eta}
                  onChange={(e) => setFormData({ ...formData, eta: e.target.value })}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Arrival Date"
                  type="date"
                  value={formData.arrival_date}
                  onChange={(e) => setFormData({ ...formData, arrival_date: e.target.value })}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
            </Grid>

            <Divider sx={{ my: 2 }}>Costs</Divider>

            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Freight Cost Amount"
                  type="number"
                  value={formData.freight_cost_amount}
                  onChange={(e) => setFormData({ ...formData, freight_cost_amount: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Freight Cost Currency"
                  value={formData.freight_cost_currency}
                  onChange={(e) => setFormData({ ...formData, freight_cost_currency: e.target.value as any })}
                  select
                  fullWidth
                >
                  {CURRENCIES.map((curr) => (
                    <MenuItem key={curr.value} value={curr.value}>
                      {curr.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Duty Cost Amount"
                  type="number"
                  value={formData.duty_cost_amount}
                  onChange={(e) => setFormData({ ...formData, duty_cost_amount: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Duty Cost Currency"
                  value={formData.duty_cost_currency}
                  onChange={(e) => setFormData({ ...formData, duty_cost_currency: e.target.value as any })}
                  select
                  fullWidth
                >
                  {CURRENCIES.map((curr) => (
                    <MenuItem key={curr.value} value={curr.value}>
                      {curr.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Clearing Cost Amount"
                  type="number"
                  value={formData.clearing_cost_amount}
                  onChange={(e) => setFormData({ ...formData, clearing_cost_amount: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Clearing Cost Currency"
                  value={formData.clearing_cost_currency}
                  onChange={(e) => setFormData({ ...formData, clearing_cost_currency: e.target.value as any })}
                  select
                  fullWidth
                >
                  {CURRENCIES.map((curr) => (
                    <MenuItem key={curr.value} value={curr.value}>
                      {curr.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Local Transport Cost Amount"
                  type="number"
                  value={formData.local_transport_cost_amount}
                  onChange={(e) => setFormData({ ...formData, local_transport_cost_amount: e.target.value })}
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label="Local Transport Cost Currency"
                  value={formData.local_transport_cost_currency}
                  onChange={(e) => setFormData({ ...formData, local_transport_cost_currency: e.target.value as any })}
                  select
                  fullWidth
                >
                  {CURRENCIES.map((curr) => (
                    <MenuItem key={curr.value} value={curr.value}>
                      {curr.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ContainersPage;

