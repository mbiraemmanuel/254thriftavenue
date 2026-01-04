import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Switch,
  Chip,
  CircularProgress,
  IconButton,
  Tooltip,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Divider,
} from '@mui/material';
import {
  Edit as EditIcon,
  AdminPanelSettings as AdminIcon,
  Person as PersonIcon,
  Save as SaveIcon,
  Close as CloseIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { User, UpdateUserRequest } from '../../types/user';
import { UserRole } from '../../types/profile';
import { useCurrencies } from '../../hooks/useCurrencies';
import toast from 'react-hot-toast';

interface Warehouse {
  id: string;
  name: string;
  code: string;
  location?: string | null;
  is_active: boolean;
}

interface UserWithEmail extends User {
  email?: string | null;
}

interface UsersPageProps {
  hideHeader?: boolean;
}

const UsersPage: React.FC<UsersPageProps> = ({ hideHeader = false }) => {
  const { profile, updateProfile } = useAuth();
  const { currencies, loading: currenciesLoading } = useCurrencies();
  const [users, setUsers] = useState<UserWithEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState<UserWithEmail | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [superAdminConfirmOpen, setSuperAdminConfirmOpen] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState<UpdateUserRequest | null>(null);
  const [editFormData, setEditFormData] = useState<UpdateUserRequest>({
    first_name: '',
    middle_initial: '',
    last_name: '',
    role: 'Viewer',
    organization_id: '',
    default_warehouse_id: '',
    preferred_supply_currency: 'USD',
    preferred_sales_currency: 'KES',
    preferred_reporting_currency: 'USD',
    test_mode_enabled: false,
  });

  useEffect(() => {
    if (profile?.role === 'Administrator' || profile?.role === 'Super Administrator') {
      loadUsers();
      loadWarehouses();
      loadOrganizations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.role, profile?.organization_id]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/users');
      console.log('Users API response:', response.data);
      if (response.data.success && response.data.data) {
        setUsers(response.data.data || []);
      } else {
        console.error('Unexpected response format:', response.data);
        toast.error('Unexpected response format from server');
        setUsers([]);
      }
    } catch (error: any) {
      console.error('Error loading users:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      const errorMessage = error.response?.data?.error?.message || error.message || 'Failed to load users';
      toast.error(errorMessage);
      setUsers([]);
    } finally {
      setLoading(false);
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

  const loadOrganizations = async () => {
    try {
      // Load organizations for both Super Administrators (editable) and Administrators (read-only display)
      if (profile?.role === 'Super Administrator' || profile?.role === 'Administrator') {
        const response = await apiClient.get('/api/organizations');
        setOrganizations(response.data.data || []);
      }
    } catch (error: any) {
      console.error('Error loading organizations:', error);
    }
  };

  const handleToggleTestMode = async (userId: string, currentValue: boolean) => {
    try {
      const response = await apiClient.patch(`/api/users/${userId}/test-mode`, {
        test_mode_enabled: !currentValue,
      });

      if (response.data.success) {
        toast.success(response.data.message || 'Test mode updated successfully');
        // Update local state
        setUsers(users.map(u => 
          u.id === userId 
            ? { ...u, test_mode_enabled: !currentValue }
            : u
        ));
        
        // If the user being toggled is the current logged-in user, update profile locally to update the chip
        if (profile?.id === userId && updateProfile) {
          updateProfile({ test_mode_enabled: !currentValue });
        }
      }
    } catch (error: any) {
      console.error('Error toggling test mode:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to toggle test mode');
    }
  };

  const handleEditClick = (user: UserWithEmail) => {
    setEditingUser(user);
    setEditFormData({
      first_name: user.first_name || '',
      middle_initial: user.middle_initial || '',
      last_name: user.last_name || '',
      role: user.role,
      organization_id: user.organization_id || '',
      default_warehouse_id: user.default_warehouse_id || '',
      preferred_supply_currency: user.preferred_supply_currency || 'USD',
      preferred_sales_currency: user.preferred_sales_currency || 'KES',
      preferred_reporting_currency: user.preferred_reporting_currency || 'USD',
      test_mode_enabled: user.test_mode_enabled || false,
    });
    setEditDialogOpen(true);
  };

  const handleEditSave = async () => {
    if (!editingUser) return;

    try {
      setSaving(true);
      const updateData: UpdateUserRequest = {};

      if (editFormData.first_name !== (editingUser.first_name || '')) {
        updateData.first_name = editFormData.first_name || null;
      }
      if (editFormData.middle_initial !== (editingUser.middle_initial || '')) {
        updateData.middle_initial = editFormData.middle_initial || null;
      }
      if (editFormData.last_name !== (editingUser.last_name || '')) {
        updateData.last_name = editFormData.last_name || null;
      }
      // Role change validation
      if (editFormData.role !== editingUser.role) {
        const isElevatingToSuperAdmin = editFormData.role === 'Super Administrator';
        const isAdmin = profile?.role === 'Administrator';
        const isSuperAdmin = profile?.role === 'Super Administrator';
        const isChangingSelf = editingUser.id === profile?.id;
        
        // Admins cannot elevate anyone (including themselves) to Super Administrator
        if (isAdmin && isElevatingToSuperAdmin) {
          toast.error('Admins cannot elevate users to Super Administrator role');
          setSaving(false);
          return;
        }
        
        // Super admins need confirmation when elevating to Super Administrator
        if (isSuperAdmin && isElevatingToSuperAdmin && editingUser.role !== 'Super Administrator') {
          setPendingUpdate({ ...updateData, role: editFormData.role });
          setSuperAdminConfirmOpen(true);
          setSaving(false);
          return;
        }
        
        updateData.role = editFormData.role;
      }
      if (editFormData.default_warehouse_id !== (editingUser.default_warehouse_id || '')) {
        updateData.default_warehouse_id = editFormData.default_warehouse_id || null;
      }
      if (editFormData.preferred_supply_currency !== editingUser.preferred_supply_currency) {
        updateData.preferred_supply_currency = editFormData.preferred_supply_currency;
      }
      if (editFormData.preferred_sales_currency !== editingUser.preferred_sales_currency) {
        updateData.preferred_sales_currency = editFormData.preferred_sales_currency;
      }
      if (editFormData.preferred_reporting_currency !== editingUser.preferred_reporting_currency) {
        updateData.preferred_reporting_currency = editFormData.preferred_reporting_currency;
      }
      if (editFormData.test_mode_enabled !== editingUser.test_mode_enabled) {
        updateData.test_mode_enabled = editFormData.test_mode_enabled;
      }
      // Only super administrators can change organization_id
      if (profile?.role === 'Super Administrator' && editFormData.organization_id !== (editingUser.organization_id || '')) {
        updateData.organization_id = editFormData.organization_id || null;
      }
      // Admins cannot change organization
      if (profile?.role === 'Administrator' && editFormData.organization_id !== (editingUser.organization_id || '')) {
        toast.error('Admins cannot change user organization');
        setSaving(false);
        return;
      }

      if (Object.keys(updateData).length === 0) {
        toast('No changes to save', { icon: 'ℹ️' });
        setEditDialogOpen(false);
        return;
      }

      const response = await apiClient.patch(`/api/users/${editingUser.id}`, updateData);

      if (response.data.success) {
        toast.success('User updated successfully');
        await loadUsers(); // Reload users list
        setEditDialogOpen(false);
        setEditingUser(null);
      }
    } catch (error: any) {
      console.error('Error updating user:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleEditCancel = () => {
    setEditDialogOpen(false);
    setEditingUser(null);
  };

  const handleSuperAdminConfirm = async () => {
    if (!editingUser || !pendingUpdate) return;
    
    try {
      setSaving(true);
      // Build complete update data including all other changes
      const completeUpdate: UpdateUserRequest = { ...pendingUpdate };
      
      // Add other fields that might have changed
      if (editFormData.first_name !== (editingUser.first_name || '')) {
        completeUpdate.first_name = editFormData.first_name || null;
      }
      if (editFormData.middle_initial !== (editingUser.middle_initial || '')) {
        completeUpdate.middle_initial = editFormData.middle_initial || null;
      }
      if (editFormData.last_name !== (editingUser.last_name || '')) {
        completeUpdate.last_name = editFormData.last_name || null;
      }
      if (editFormData.default_warehouse_id !== (editingUser.default_warehouse_id || '')) {
        completeUpdate.default_warehouse_id = editFormData.default_warehouse_id || null;
      }
      if (editFormData.preferred_supply_currency !== editingUser.preferred_supply_currency) {
        completeUpdate.preferred_supply_currency = editFormData.preferred_supply_currency;
      }
      if (editFormData.preferred_sales_currency !== editingUser.preferred_sales_currency) {
        completeUpdate.preferred_sales_currency = editFormData.preferred_sales_currency;
      }
      if (editFormData.preferred_reporting_currency !== editingUser.preferred_reporting_currency) {
        completeUpdate.preferred_reporting_currency = editFormData.preferred_reporting_currency;
      }
      if (editFormData.test_mode_enabled !== editingUser.test_mode_enabled) {
        completeUpdate.test_mode_enabled = editFormData.test_mode_enabled;
      }
      if (profile?.role === 'Super Administrator' && editFormData.organization_id !== (editingUser.organization_id || '')) {
        completeUpdate.organization_id = editFormData.organization_id || null;
      }
      
      const response = await apiClient.patch(`/api/users/${editingUser.id}`, completeUpdate);

      if (response.data.success) {
        toast.success('User elevated to Super Administrator successfully');
        await loadUsers(); // Reload users list
        setEditDialogOpen(false);
        setEditingUser(null);
        setSuperAdminConfirmOpen(false);
        setPendingUpdate(null);
      }
    } catch (error: any) {
      console.error('Error updating user:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleSuperAdminCancel = () => {
    setSuperAdminConfirmOpen(false);
    setPendingUpdate(null);
    setSaving(false);
  };

  const handleEditChange = (field: keyof UpdateUserRequest, value: any) => {
    setEditFormData(prev => ({ ...prev, [field]: value }));
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'Administrator':
        return 'error';
      case 'Manager':
        return 'warning';
      case 'Accountant':
        return 'info';
      case 'Warehouse Staff':
        return 'success';
      default:
        return 'default';
    }
  };

  const getUserDisplayName = (user: UserWithEmail) => {
    if (user.first_name || user.last_name) {
      const parts = [
        user.first_name || '',
        user.middle_initial ? `${user.middle_initial}.` : '',
        user.last_name || ''
      ].filter(Boolean);
      return parts.join(' ').trim();
    }
    return user.full_name || user.email || 'Unnamed User';
  };

  const allRoles: UserRole[] = ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'];
  
  // Filter roles based on current user's permissions
  const getAvailableRoles = (): UserRole[] => {
    if (profile?.role === 'Super Administrator') {
      return allRoles; // Super admins can assign any role
    }
    if (profile?.role === 'Administrator') {
      // Admins can assign any role except Super Administrator
      return allRoles.filter(role => role !== 'Super Administrator');
    }
    return [];
  };
  
  const roles = getAvailableRoles();

  if (profile?.role !== 'Administrator' && profile?.role !== 'Super Administrator') {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access this page. Admin or super administrator access required.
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
      {!hideHeader && (
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4" component="h1">
            User Management
          </Typography>
        </Box>
      )}

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Name</strong></TableCell>
                <TableCell><strong>Email</strong></TableCell>
                <TableCell><strong>Role</strong></TableCell>
                <TableCell><strong>Organization</strong></TableCell>
                <TableCell><strong>Default Warehouse</strong></TableCell>
                <TableCell><strong>Test Mode</strong></TableCell>
                <TableCell><strong>Supply Currency</strong></TableCell>
                <TableCell><strong>Sales Currency</strong></TableCell>
                <TableCell><strong>Reporting Currency</strong></TableCell>
                <TableCell><strong>Actions</strong></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No users found
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell
                      sx={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: 200,
                      }}
                    >
                      <Box display="flex" alignItems="center" gap={1}>
                        {user.role === 'Administrator' || user.role === 'Super Administrator' ? (
                          <AdminIcon fontSize="small" color="error" />
                        ) : (
                          <PersonIcon fontSize="small" />
                        )}
                        <Typography variant="body2" noWrap>
                          {getUserDisplayName(user)}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell
                      sx={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: 250,
                      }}
                    >
                      <Typography variant="body2" noWrap>
                        {user.email || 'N/A'}
                      </Typography>
                    </TableCell>
                    <TableCell
                      sx={{
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Chip
                        label={user.role}
                        color={getRoleColor(user.role)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell
                      sx={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: 200,
                      }}
                    >
                      <Typography variant="body2" noWrap>
                        {(user as any).organization?.name || user.organization_id || 'N/A'}
                      </Typography>
                    </TableCell>
                    <TableCell
                      sx={{
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: 200,
                      }}
                    >
                      <Typography variant="body2" noWrap>
                        {user.default_warehouse_id
                          ? warehouses.find((w) => w.id === user.default_warehouse_id)?.name || 'N/A'
                          : 'N/A'}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Tooltip
                        title={
                          profile?.role === 'Administrator' || profile?.role === 'Super Administrator'
                            ? user.test_mode_enabled
                              ? 'Test Mode Enabled - Click to disable'
                              : 'Test Mode Disabled - Click to enable'
                            : 'Only administrators and super administrators can toggle test mode'
                        }
                      >
                        <span>
                          <Switch
                            checked={user.test_mode_enabled}
                            onChange={() => handleToggleTestMode(user.id, user.test_mode_enabled)}
                            disabled={profile?.role !== 'Administrator' && profile?.role !== 'Super Administrator'}
                            color="warning"
                          />
                        </span>
                      </Tooltip>
                    </TableCell>
                    <TableCell>{user.preferred_supply_currency}</TableCell>
                    <TableCell>{user.preferred_sales_currency}</TableCell>
                    <TableCell>{user.preferred_reporting_currency}</TableCell>
                    <TableCell>
                      <Tooltip title="Edit User">
                        <IconButton size="small" onClick={() => handleEditClick(user)}>
                          <EditIcon />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onClose={handleEditCancel} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box display="flex" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">Edit User</Typography>
            <IconButton size="small" onClick={handleEditCancel}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {editingUser && (
            <Box sx={{ mt: 2 }}>
              <Grid container spacing={3}>
                {/* Personal Information Section */}
                <Grid item xs={12}>
                  <Typography variant="h6" gutterBottom>
                    Personal Information
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} md={4}>
                  <TextField
                    fullWidth
                    label="First Name"
                    value={editFormData.first_name || ''}
                    onChange={(e) => handleEditChange('first_name', e.target.value)}
                    helperText="User's first name"
                  />
                </Grid>

                <Grid item xs={12} md={2}>
                  <TextField
                    fullWidth
                    label="Middle Initial"
                    value={editFormData.middle_initial || ''}
                    onChange={(e) => handleEditChange('middle_initial', e.target.value.toUpperCase().substring(0, 1))}
                    helperText="M.I."
                    inputProps={{ maxLength: 1 }}
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Last Name"
                    value={editFormData.last_name || ''}
                    onChange={(e) => handleEditChange('last_name', e.target.value)}
                    helperText="User's last name"
                  />
                </Grid>

                <Grid item xs={12} md={6}>
                  <TextField
                    fullWidth
                    label="Email"
                    value={editingUser.email || ''}
                    disabled
                    helperText="Email is managed by authentication provider"
                  />
                </Grid>

                {/* Organization field - editable for Super Administrators, read-only for Administrators */}
                {profile?.role === 'Super Administrator' ? (
                  <Grid item xs={12} md={6}>
                    <FormControl fullWidth>
                      <InputLabel>Organization</InputLabel>
                      <Select
                        value={editFormData.organization_id || ''}
                        label="Organization"
                        onChange={(e) => handleEditChange('organization_id', e.target.value)}
                      >
                        <MenuItem value="">None</MenuItem>
                        {organizations.map((org) => (
                          <MenuItem key={org.id} value={org.id}>
                            {org.name} ({org.code})
                          </MenuItem>
                        ))}
                      </Select>
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                        User's organization assignment (super admin only)
                      </Typography>
                    </FormControl>
                  </Grid>
                ) : (
                  <Grid item xs={12} md={6}>
                    <TextField
                      fullWidth
                      label="Organization"
                      value={
                        (editingUser as any).organization
                          ? `${(editingUser as any).organization.name} (${(editingUser as any).organization.code})`
                          : editingUser.organization_id || 'N/A'
                      }
                      disabled
                      helperText="User's organization assignment"
                    />
                  </Grid>
                )}

                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Role</InputLabel>
                    <Select
                      value={editFormData.role}
                      label="Role"
                      onChange={(e) => handleEditChange('role', e.target.value as UserRole)}
                    >
                      {roles.map((role) => (
                        <MenuItem key={role} value={role}>
                          {role}
                        </MenuItem>
                      ))}
                    </Select>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      User's access level and permissions
                    </Typography>
                  </FormControl>
                </Grid>

                {/* Preferences Section */}
                <Grid item xs={12}>
                  <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                    Preferences
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} md={6}>
                  <FormControl fullWidth>
                    <InputLabel>Default Warehouse</InputLabel>
                    <Select
                      value={editFormData.default_warehouse_id || ''}
                      label="Default Warehouse"
                      onChange={(e) => handleEditChange('default_warehouse_id', e.target.value)}
                    >
                      <MenuItem value="">None</MenuItem>
                      {warehouses.map((warehouse) => (
                        <MenuItem key={warehouse.id} value={warehouse.id}>
                          {warehouse.name} {warehouse.code && `(${warehouse.code})`}
                        </MenuItem>
                      ))}
                    </Select>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                      User's preferred default warehouse
                    </Typography>
                  </FormControl>
                </Grid>

                {/* Currency Preferences Section */}
                <Grid item xs={12}>
                  <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                    Currency Preferences
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12} md={4}>
                  <FormControl fullWidth>
                    <InputLabel>Preferred Supply Currency</InputLabel>
                    <Select
                      value={editFormData.preferred_supply_currency || 'USD'}
                      label="Preferred Supply Currency"
                      onChange={(e) => handleEditChange('preferred_supply_currency', e.target.value)}
                    >
                      {currencies.length === 0 ? (
                        <MenuItem disabled>No currencies available</MenuItem>
                      ) : (
                        currencies.map((currency) => (
                          <MenuItem key={currency.code} value={currency.code}>
                            {currency.code} - {currency.name}
                          </MenuItem>
                        ))
                      )}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} md={4}>
                  <FormControl fullWidth>
                    <InputLabel>Preferred Sales Currency</InputLabel>
                    <Select
                      value={editFormData.preferred_sales_currency || 'KES'}
                      label="Preferred Sales Currency"
                      onChange={(e) => handleEditChange('preferred_sales_currency', e.target.value)}
                      disabled={currencies.length === 0 || currenciesLoading}
                    >
                      {currencies.length === 0 ? (
                        <MenuItem disabled>No currencies available</MenuItem>
                      ) : (
                        currencies.map((currency) => (
                          <MenuItem key={currency.code} value={currency.code}>
                            {currency.code} - {currency.name}
                          </MenuItem>
                        ))
                      )}
                    </Select>
                  </FormControl>
                </Grid>

                <Grid item xs={12} md={4}>
                  <FormControl fullWidth>
                    <InputLabel>Preferred Reporting Currency</InputLabel>
                    <Select
                      value={editFormData.preferred_reporting_currency || 'USD'}
                      label="Preferred Reporting Currency"
                      onChange={(e) => handleEditChange('preferred_reporting_currency', e.target.value)}
                      disabled={currencies.length === 0 || currenciesLoading}
                    >
                      {currencies.length === 0 ? (
                        <MenuItem disabled>No currencies available</MenuItem>
                      ) : (
                        currencies.map((currency) => (
                          <MenuItem key={currency.code} value={currency.code}>
                            {currency.code} - {currency.name}
                          </MenuItem>
                        ))
                      )}
                    </Select>
                  </FormControl>
                </Grid>

                {/* Test Mode Section */}
                <Grid item xs={12}>
                  <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                    Test Mode
                  </Typography>
                  <Divider sx={{ mb: 2 }} />
                </Grid>

                <Grid item xs={12}>
                  <Box display="flex" alignItems="center" gap={2}>
                    <Switch
                      checked={editFormData.test_mode_enabled || false}
                      onChange={(e) => handleEditChange('test_mode_enabled', e.target.checked)}
                      color="warning"
                    />
                    <Typography variant="body2">
                      {editFormData.test_mode_enabled ? 'Test Mode Enabled' : 'Test Mode Disabled'}
                    </Typography>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                    When enabled, user will only see and create test data
                  </Typography>
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleEditCancel} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleEditSave}
            variant="contained"
            startIcon={<SaveIcon />}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Super Admin Elevation Confirmation Dialog */}
      <Dialog open={superAdminConfirmOpen} onClose={handleSuperAdminCancel}>
        <DialogTitle>
          Confirm Super Administrator Elevation
        </DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to elevate <strong>{editingUser ? getUserDisplayName(editingUser) : 'this user'}</strong> to Super Administrator?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Super administrators have full access to all organizations and can manage all users and settings.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleSuperAdminCancel} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={handleSuperAdminConfirm}
            variant="contained"
            color="primary"
            disabled={saving}
            startIcon={<SaveIcon />}
          >
            {saving ? 'Elevating...' : 'Confirm Elevation'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default UsersPage;
