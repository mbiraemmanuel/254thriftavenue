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
  IconButton,
  Tooltip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Switch,
  FormControlLabel,
  Chip,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Warehouse as WarehouseIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface Warehouse {
  id: string;
  name: string;
  code: string;
  location?: string | null;
  is_active: boolean;
  created_by?: string | null;
  created_at: string;
  updated_by?: string | null;
  updated_at: string;
}

const WarehousesPage: React.FC = () => {
  const { profile } = useAuth();
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    location: '',
    is_active: true,
  });

  useEffect(() => {
    if (profile && (['Administrator', 'Manager', 'Super Administrator'].includes(profile.role))) {
      loadWarehouses();
    }
  }, [profile]);

  const loadWarehouses = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/warehouses');
      setWarehouses(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading warehouses:', error);
      toast.error('Failed to load warehouses');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (warehouse?: Warehouse) => {
    if (warehouse) {
      setEditingWarehouse(warehouse);
      setFormData({
        name: warehouse.name,
        code: warehouse.code,
        location: warehouse.location || '',
        is_active: warehouse.is_active,
      });
    } else {
      setEditingWarehouse(null);
      setFormData({
        name: '',
        code: '',
        location: '',
        is_active: true,
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingWarehouse(null);
    setFormData({
      name: '',
      code: '',
      location: '',
      is_active: true,
    });
  };

  const handleSave = async () => {
    try {
      if (!formData.name || !formData.code) {
        toast.error('Name and code are required');
        return;
      }

      if (editingWarehouse) {
        // Update existing warehouse
        await apiClient.patch(`/api/warehouses/${editingWarehouse.id}`, {
          name: formData.name,
          code: formData.code,
          location: formData.location || null,
          is_active: formData.is_active,
        });
        toast.success('Warehouse updated successfully');
      } else {
        // Create new warehouse
        await apiClient.post('/api/warehouses', {
          name: formData.name,
          code: formData.code,
          location: formData.location || null,
        });
        toast.success('Warehouse created successfully');
      }

      handleCloseDialog();
      loadWarehouses();
    } catch (error: any) {
      console.error('Error saving warehouse:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save warehouse');
    }
  };

  const handleDelete = async (warehouse: Warehouse) => {
    if (!window.confirm(`Are you sure you want to deactivate "${warehouse.name}"?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/warehouses/${warehouse.id}`);
      toast.success('Warehouse deactivated successfully');
      loadWarehouses();
    } catch (error: any) {
      console.error('Error deleting warehouse:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to delete warehouse');
    }
  };

  if (!profile || !['Administrator', 'Manager', 'Super Administrator'].includes(profile.role)) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access this page. Admin, Manager, or Super Administrator access required.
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
        <Typography variant="h4" component="h1">
          Warehouse Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          Add Warehouse
        </Button>
      </Box>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Code</strong></TableCell>
                <TableCell><strong>Name</strong></TableCell>
                <TableCell><strong>Location</strong></TableCell>
                <TableCell><strong>Status</strong></TableCell>
                <TableCell><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {warehouses.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No warehouses found. Create one to get started.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                warehouses.map((warehouse) => (
                  <TableRow key={warehouse.id}>
                    <TableCell>
                      <Box display="flex" alignItems="center" gap={1}>
                        <WarehouseIcon fontSize="small" color="action" />
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 'bold' }}>
                          {warehouse.code}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">
                        {warehouse.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {warehouse.location || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={warehouse.is_active ? 'Active' : 'Inactive'}
                        color={warehouse.is_active ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={1}>
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            onClick={() => handleOpenDialog(warehouse)}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {profile.role === 'Administrator' && (
                          <Tooltip title="Deactivate">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDelete(warehouse)}
                              disabled={!warehouse.is_active}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          {editingWarehouse ? 'Edit Warehouse' : 'Create New Warehouse'}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField
              fullWidth
              label="Warehouse Code"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              required
              disabled={!!editingWarehouse} // Code cannot be changed after creation
              helperText={editingWarehouse ? 'Code cannot be changed after creation' : 'Unique identifier for the warehouse'}
              inputProps={{ style: { fontFamily: 'monospace' } }}
            />
            <TextField
              fullWidth
              label="Warehouse Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <TextField
              fullWidth
              label="Location"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              multiline
              rows={2}
              helperText="Optional: Physical address or location description"
            />
            {editingWarehouse && (
              <FormControlLabel
                control={
                  <Switch
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  />
                }
                label="Active"
              />
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={!formData.name || !formData.code}>
            {editingWarehouse ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default WarehousesPage;

