import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  CircularProgress,
  Chip,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
} from '@mui/material';
import {
  Storage as ContainersIcon,
  Inventory as InventoryIcon,
  PointOfSale as SalesIcon,
  Assessment as ReportsIcon,
  QrCodeScanner as ReceivingIcon,
  Category as SKUsIcon,
  TrendingUp as TrendingUpIcon,
  ArrowForward as ArrowForwardIcon,
  LocalShipping as ShipmentIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardStats } from '../../types/dashboard';
import toast from 'react-hot-toast';

const DashboardPage: React.FC = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/dashboard/stats');
      if (response.data.success && response.data.data) {
        setStats(response.data.data);
      } else {
        console.error('Unexpected response format:', response.data);
        toast.error('Unexpected response format from server');
      }
    } catch (error: any) {
      console.error('Error loading dashboard stats:', error);
      console.error('Error response:', error.response?.data);
      const errorMessage = error.response?.data?.error?.message || error.response?.data?.error || error.message || 'Failed to load dashboard data';
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  const role = profile?.role || 'Viewer';
  const isWarehouseStaff = role === 'Warehouse Staff';
  const isManager = role === 'Manager' || role === 'Administrator';
  const isAccountant = role === 'Accountant';
  const isViewer = role === 'Viewer';

  //Format currency
  const formatCurrency = (amount: number, currency: string = 'KES') => {
    return new Intl.NumberFormat('en-KE', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  //Format date
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Dashboard
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Welcome back, {profile?.full_name || 'User'}. Here's an overview of your operations.
      </Typography>

      {/*Key Metrics Cards*/}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom variant="body2">
                Total Containers
              </Typography>
              <Typography variant="h4">
                {stats?.containers.total || 0}
              </Typography>
              <Box sx={{ mt: 1 }}>
                <Chip
                  label={`${stats?.containers.byStatus.planned || 0} Planned`}
                  size="small"
                  sx={{ mr: 0.5 }}
                />
                <Chip
                  label={`${stats?.containers.byStatus.received || 0} Received`}
                  size="small"
                  color="success"
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom variant="body2">
                Bales in Stock
              </Typography>
              <Typography variant="h4">
                {stats?.bales.inStock || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Available for sale
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom variant="body2">
                Recent Sales (7 days)
              </Typography>
              <Typography variant="h4">
                {stats?.sales.recentCount || 0}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {formatCurrency(stats?.sales.recentTotal || 0)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Typography color="text.secondary" gutterBottom variant="body2">
                All-Time Sales
              </Typography>
              <Typography variant="h4">
                {formatCurrency(stats?.sales.allTimeTotal || 0)}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Total revenue
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/*Quick Actions - Role Specific*/}
        <Grid item xs={12} md={isWarehouseStaff ? 12 : 8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Quick Actions
              </Typography>
              <Grid container spacing={2} sx={{ mt: 1 }}>
                {isWarehouseStaff && (
                  <>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="contained"
                        fullWidth
                        startIcon={<ReceivingIcon />}
                        onClick={() => navigate('/receiving')}
                        sx={{ py: 1.5 }}
                      >
                        Receive Container
                      </Button>
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="contained"
                        color="success"
                        fullWidth
                        startIcon={<SalesIcon />}
                        onClick={() => navigate('/sales/new')}
                        sx={{ py: 1.5 }}
                      >
                        New Sale
                      </Button>
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="outlined"
                        fullWidth
                        startIcon={<InventoryIcon />}
                        onClick={() => navigate('/inventory')}
                        sx={{ py: 1.5 }}
                      >
                        View Stock
                      </Button>
                    </Grid>
                  </>
                )}

                {isManager && (
                  <>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="contained"
                        fullWidth
                        startIcon={<ContainersIcon />}
                        onClick={() => navigate('/containers')}
                        sx={{ py: 1.5 }}
                      >
                        Manage Containers
                      </Button>
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="contained"
                        color="secondary"
                        fullWidth
                        startIcon={<SKUsIcon />}
                        onClick={() => navigate('/skus')}
                        sx={{ py: 1.5 }}
                      >
                        Manage SKUs
                      </Button>
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="outlined"
                        fullWidth
                        startIcon={<ReportsIcon />}
                        onClick={() => navigate('/reports')}
                        sx={{ py: 1.5 }}
                      >
                        View Reports
                      </Button>
                    </Grid>
                  </>
                )}

                {isAccountant && (
                  <>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="contained"
                        fullWidth
                        startIcon={<SalesIcon />}
                        onClick={() => navigate('/sales')}
                        sx={{ py: 1.5 }}
                      >
                        View Sales
                      </Button>
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="contained"
                        color="secondary"
                        fullWidth
                        startIcon={<TrendingUpIcon />}
                        onClick={() => navigate('/reports/container-profit')}
                        sx={{ py: 1.5 }}
                      >
                        Profit Reports
                      </Button>
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="outlined"
                        fullWidth
                        startIcon={<ReportsIcon />}
                        onClick={() => navigate('/reports')}
                        sx={{ py: 1.5 }}
                      >
                        All Reports
                      </Button>
                    </Grid>
                  </>
                )}

                {isViewer && (
                  <>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="outlined"
                        fullWidth
                        startIcon={<InventoryIcon />}
                        onClick={() => navigate('/inventory')}
                        sx={{ py: 1.5 }}
                      >
                        View Inventory
                      </Button>
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                      <Button
                        variant="outlined"
                        fullWidth
                        startIcon={<ReportsIcon />}
                        onClick={() => navigate('/reports')}
                        sx={{ py: 1.5 }}
                      >
                        View Reports
                      </Button>
                    </Grid>
                  </>
                )}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/*Recent Activity - Only for Manager/Admin/Accountant*/}
        {(isManager || isAccountant) && (
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Recent Activity
                </Typography>
                {stats?.activity.recent && stats.activity.recent.length > 0 ? (
                  <List dense>
                    {stats.activity.recent.slice(0, 5).map((activity, index) => (
                      <React.Fragment key={activity.id}>
                        <ListItem>
                          <ListItemIcon>
                            {activity.movement_type === 'in' ? (
                              <ArrowForwardIcon color="success" />
                            ) : activity.movement_type === 'out' ? (
                              <ArrowForwardIcon color="error" sx={{ transform: 'rotate(180deg)' }} />
                            ) : (
                              <ArrowForwardIcon color="warning" />
                            )}
                          </ListItemIcon>
                          <ListItemText
                            primary={
                              <Typography variant="body2">
                                {activity.movement_type === 'in' ? 'Received' : activity.movement_type === 'out' ? 'Sold' : 'Adjusted'}: {activity.bales?.bale_code || 'N/A'}
                              </Typography>
                            }
                            secondary={
                              <Typography variant="caption" color="text.secondary">
                                {formatDate(activity.movement_date)} • {activity.bales?.skus?.name || 'Unknown SKU'}
                              </Typography>
                            }
                          />
                        </ListItem>
                        {index < stats.activity.recent.length - 1 && index < 4 && <Divider />}
                      </React.Fragment>
                    ))}
                  </List>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No recent activity
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        )}

        {/*Recent Sales Orders - For Accountant and Manager/Admin*/}
        {(isAccountant || isManager) && stats?.sales.recentOrders && stats.sales.recentOrders.length > 0 && (
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                  <Typography variant="h6">
                    Recent Sales Orders
                  </Typography>
                  <Button
                    size="small"
                    endIcon={<ArrowForwardIcon />}
                    onClick={() => navigate('/sales')}
                  >
                    View All
                  </Button>
                </Box>
                <Grid container spacing={2}>
                  {stats.sales.recentOrders.slice(0, 6).map((order) => (
                    <Grid item xs={12} sm={6} md={4} key={order.id}>
                      <Paper variant="outlined" sx={{ p: 2 }}>
                        <Typography variant="body2" color="text.secondary">
                          {formatDate(order.order_date)}
                        </Typography>
                        <Typography variant="h6">
                          {formatCurrency(order.total_amount, order.currency_code)}
                        </Typography>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
              </CardContent>
            </Card>
          </Grid>
        )}
      </Grid>
    </Box>
  );
};

export default DashboardPage;
