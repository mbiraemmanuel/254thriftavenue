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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Switch,
  FormControlLabel,
  CircularProgress,
  Alert,
  IconButton,
  Tooltip,
  Chip,
  Grid,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Close as CloseIcon,
  Save as SaveIcon,
  People as PeopleIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { Organization, CreateOrganizationRequest, UpdateOrganizationRequest } from '../../types/organization';
import toast from 'react-hot-toast';

const OrganizationsPage: React.FC = () => {
  const { profile } = useAuth();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    is_active: true,
  });

  useEffect(() => {
    if (profile?.role === 'Super Administrator') {
      loadOrganizations();
    }
  }, [profile]);

  const loadOrganizations = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/organizations');
      if (response.data.success) {
        setOrganizations(response.data.data || []);
      }
    } catch (error: any) {
      console.error('Error loading organizations:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to load organizations');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (org?: Organization) => {
    if (org) {
      setEditingOrg(org);
      setFormData({
        name: org.name,
        code: org.code,
        is_active: org.is_active,
      });
    } else {
      setEditingOrg(null);
      setFormData({
        name: '',
        code: '',
        is_active: true,
      });
    }
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingOrg(null);
    setFormData({
      name: '',
      code: '',
      is_active: true,
    });
  };

  const handleSave = async () => {
    try {
      setSaving(true);

      if (!formData.name || !formData.code) {
        toast.error('Name and code are required');
        return;
      }

      if (editingOrg) {
        // Update existing organization
        const updateData: UpdateOrganizationRequest = {};
        if (formData.name !== editingOrg.name) updateData.name = formData.name;
        if (formData.code !== editingOrg.code) updateData.code = formData.code;
        if (formData.is_active !== editingOrg.is_active) updateData.is_active = formData.is_active;

        if (Object.keys(updateData).length === 0) {
          toast('No changes to save', { icon: 'ℹ️' });
          handleCloseDialog();
          return;
        }

        await apiClient.patch(`/api/organizations/${editingOrg.id}`, updateData);
        toast.success('Organization updated successfully');
      } else {
        // Create new organization
        const createData: CreateOrganizationRequest = {
          name: formData.name,
          code: formData.code,
          is_active: formData.is_active,
        };

        await apiClient.post('/api/organizations', createData);
        toast.success('Organization created successfully');
      }

      handleCloseDialog();
      await loadOrganizations();
    } catch (error: any) {
      console.error('Error saving organization:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to save organization');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (org: Organization) => {
    if (!window.confirm(`Are you sure you want to delete "${org.name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/organizations/${org.id}`);
      toast.success('Organization deleted successfully');
      await loadOrganizations();
    } catch (error: any) {
      console.error('Error deleting organization:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to delete organization');
    }
  };

  if (profile?.role !== 'Super Administrator') {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access this page. Super administrator access required.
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
          Manage Organizations
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => handleOpenDialog()}
        >
          New Organization
        </Button>
      </Box>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Name</strong></TableCell>
                <TableCell><strong>Code</strong></TableCell>
                <TableCell><strong>Status</strong></TableCell>
                <TableCell><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {organizations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No organizations found
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                organizations.map((org) => (
                  <TableRow key={org.id}>
                    <TableCell>
                      <Typography variant="body2" fontWeight="medium">
                        {org.name}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={org.code} size="small" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={org.is_active ? 'Active' : 'Inactive'}
                        color={org.is_active ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={1}>
                        <Tooltip title="Edit Organization">
                          <IconButton size="small" onClick={() => handleOpenDialog(org)}>
                            <EditIcon />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Organization">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDelete(org)}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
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
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">
              {editingOrg ? 'Edit Organization' : 'New Organization'}
            </Typography>
            <IconButton size="small" onClick={handleCloseDialog}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Organization Name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  helperText="The display name of the organization"
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Organization Code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  required
                  helperText="Unique code identifier (e.g., DEFAULT, ORG001)"
                  inputProps={{ style: { textTransform: 'uppercase' } }}
                />
              </Grid>
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    />
                  }
                  label="Active"
                />
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  Inactive organizations cannot be assigned to new users
                </Typography>
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            startIcon={<SaveIcon />}
            disabled={saving || !formData.name || !formData.code}
          >
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default OrganizationsPage;

