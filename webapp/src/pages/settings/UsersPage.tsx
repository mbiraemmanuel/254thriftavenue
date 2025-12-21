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
} from '@mui/material';
import {
  Edit as EditIcon,
  AdminPanelSettings as AdminIcon,
  Person as PersonIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { User } from '../../types/user';
import toast from 'react-hot-toast';

const UsersPage: React.FC = () => {
  const { profile } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile?.role === 'admin') {
      loadUsers();
    }
  }, [profile]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/users');
      setUsers(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading users:', error);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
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
      }
    } catch (error: any) {
      console.error('Error toggling test mode:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to toggle test mode');
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'error';
      case 'manager':
        return 'warning';
      case 'accountant':
        return 'info';
      case 'warehouse_staff':
        return 'success';
      default:
        return 'default';
    }
  };

  if (profile?.role !== 'admin') {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access this page. Admin access required.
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
          User Management
        </Typography>
      </Box>

      <Paper>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell><strong>Name</strong></TableCell>
                <TableCell><strong>Role</strong></TableCell>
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
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="text.secondary">
                      No users found
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <Box display="flex" alignItems="center" gap={1}>
                        {user.role === 'admin' ? (
                          <AdminIcon fontSize="small" color="error" />
                        ) : (
                          <PersonIcon fontSize="small" />
                        )}
                        <Typography variant="body2">
                          {user.full_name || 'Unnamed User'}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={user.role}
                        color={getRoleColor(user.role)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      <Tooltip title={user.test_mode_enabled ? 'Test Mode Enabled' : 'Test Mode Disabled'}>
                        <Switch
                          checked={user.test_mode_enabled}
                          onChange={() => handleToggleTestMode(user.id, user.test_mode_enabled)}
                          color="warning"
                        />
                      </Tooltip>
                    </TableCell>
                    <TableCell>{user.preferred_supply_currency}</TableCell>
                    <TableCell>{user.preferred_sales_currency}</TableCell>
                    <TableCell>{user.preferred_reporting_currency}</TableCell>
                    <TableCell>
                      <Tooltip title="Edit User (Coming Soon)">
                        <IconButton size="small" disabled>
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
    </Box>
  );
};

export default UsersPage;

