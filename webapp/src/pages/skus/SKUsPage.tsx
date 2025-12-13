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
  Alert,
} from '@mui/material';
import { Add as AddIcon, Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { SKU, SKU_CATEGORIES, SKU_GRADES } from '../../types/sku';
import toast from 'react-hot-toast';

const SKUsPage: React.FC = () => {
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingSku, setEditingSku] = useState<SKU | null>(null);
  const [formData, setFormData] = useState({
    sku_code: '',
    name: '',
    category: 'ladies_wear' as SKU['category'],
    subcategory: '',
    grade_default: '' as SKU['grade_default'] | '',
    default_bale_weight_kg: '',
    default_pieces_per_bale: '',
    is_active: true,
  });

  useEffect(() => {
    loadSKUs();
  }, []);

  const loadSKUs = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/skus');
      setSkus(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading SKUs:', error);
      toast.error('Failed to load SKUs');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (sku?: SKU) => {
    if (sku) {
      setEditingSku(sku);
      setFormData({
        sku_code: sku.sku_code,
        name: sku.name,
        category: sku.category,
        subcategory: sku.subcategory || '',
        grade_default: sku.grade_default || '',
        default_bale_weight_kg: sku.default_bale_weight_kg?.toString() || '',
        default_pieces_per_bale: sku.default_pieces_per_bale || '',
        is_active: sku.is_active,
      });
    } else {
      setEditingSku(null);
      setFormData({
        sku_code: '',
        name: '',
        category: 'ladies_wear',
        subcategory: '',
        grade_default: '',
        default_bale_weight_kg: '',
        default_pieces_per_bale: '',
        is_active: true,
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingSku(null);
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        ...formData,
        default_bale_weight_kg: formData.default_bale_weight_kg ? parseFloat(formData.default_bale_weight_kg) : undefined,
        grade_default: formData.grade_default || undefined,
        subcategory: formData.subcategory || undefined,
        default_pieces_per_bale: formData.default_pieces_per_bale || undefined,
      };

      if (editingSku) {
        // Update - don't include sku_code
        const { sku_code, ...updateData } = payload;
        await apiClient.patch(`/api/skus/${editingSku.id}`, updateData);
        toast.success('SKU updated successfully');
      } else {
        await apiClient.post('/api/skus', payload);
        toast.success('SKU created successfully');
      }
      handleCloseDialog();
      loadSKUs();
    } catch (error: any) {
      console.error('Error saving SKU:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save SKU');
    }
  };

  const handleDelete = async (sku: SKU) => {
    if (!window.confirm(`Are you sure you want to delete SKU "${sku.sku_code}"?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/skus/${sku.id}`);
      toast.success('SKU deleted successfully');
      loadSKUs();
    } catch (error: any) {
      console.error('Error deleting SKU:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to delete SKU');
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
          SKUs
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          New SKU
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Code</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Subcategory</TableCell>
              <TableCell>Default Grade</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {skus.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No SKUs found. Create your first SKU to get started.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              skus.map((sku) => (
                <TableRow key={sku.id}>
                  <TableCell>
                    <Typography variant="body2" fontWeight="bold">
                      {sku.sku_code}
                    </Typography>
                  </TableCell>
                  <TableCell>{sku.name}</TableCell>
                  <TableCell>
                    {SKU_CATEGORIES.find(c => c.value === sku.category)?.label || sku.category}
                  </TableCell>
                  <TableCell>{sku.subcategory || '-'}</TableCell>
                  <TableCell>
                    {sku.grade_default
                      ? SKU_GRADES.find(g => g.value === sku.grade_default)?.label || sku.grade_default
                      : '-'}
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={sku.is_active ? 'Active' : 'Inactive'}
                      color={sku.is_active ? 'success' : 'default'}
                      size="small"
                    />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      onClick={() => handleOpenDialog(sku)}
                      color="primary"
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      size="small"
                      onClick={() => handleDelete(sku)}
                      color="error"
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{editingSku ? 'Edit SKU' : 'New SKU'}</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="SKU Code"
              value={formData.sku_code}
              onChange={(e) => setFormData({ ...formData, sku_code: e.target.value.toUpperCase() })}
              required
              disabled={!!editingSku}
              fullWidth
              helperText={editingSku ? 'SKU code cannot be changed' : 'Unique identifier for this SKU'}
            />
            <TextField
              label="Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              fullWidth
            />
            <TextField
              label="Category"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value as SKU['category'] })}
              required
              select
              fullWidth
            >
              {SKU_CATEGORIES.map((cat) => (
                <MenuItem key={cat.value} value={cat.value}>
                  {cat.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Subcategory"
              value={formData.subcategory}
              onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
              fullWidth
            />
            <TextField
              label="Default Grade"
              value={formData.grade_default}
              onChange={(e) => setFormData({ ...formData, grade_default: e.target.value as SKU['grade_default'] | '' })}
              select
              fullWidth
            >
              <MenuItem value="">None</MenuItem>
              {SKU_GRADES.map((grade) => (
                <MenuItem key={grade.value} value={grade.value}>
                  {grade.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Default Bale Weight (kg)"
              type="number"
              value={formData.default_bale_weight_kg}
              onChange={(e) => setFormData({ ...formData, default_bale_weight_kg: e.target.value })}
              fullWidth
            />
            <TextField
              label="Default Pieces per Bale"
              value={formData.default_pieces_per_bale}
              onChange={(e) => setFormData({ ...formData, default_pieces_per_bale: e.target.value })}
              fullWidth
            />
            <TextField
              label="Status"
              value={formData.is_active ? 'active' : 'inactive'}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.value === 'active' })}
              select
              fullWidth
            >
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained">
            {editingSku ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SKUsPage;

