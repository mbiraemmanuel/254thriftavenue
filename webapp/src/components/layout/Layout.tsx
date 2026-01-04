import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Container,
  Box,
  Chip,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Tooltip,
  Divider,
  Select,
  MenuItem,
  FormControl,
} from '@mui/material';
import {
    Dashboard as DashboardIcon,
    Business as BusinessIcon,
    ShoppingCart as DealsIcon,
    LocalShipping as ShipmentsIcon,
    DirectionsBoat as InboundShipmentsIcon,
    Inventory as InventoryIcon,
    Receipt as BillsIcon,
    Description as InvoiceIcon,
    Category as SKUsIcon,
    Warehouse as WarehouseIcon,
    DocumentScanner as ReceivingIcon,
    Label as BarcodeIcon,
    PointOfSale as SalesIcon,
    Assessment as ReportsIcon,
    Settings as SettingsIcon,
    TrendingUp as FXIcon,
    Logout as LogoutIcon,
    Menu as MenuIcon,
    Storefront as StorefrontIcon,
  } from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import { useReportPermissions } from '../../hooks/useReportPermissions';
import apiClient from '../../services/apiClient';
import { AppSettings } from '../../types/appSettings';
import { Organization } from '../../types/organization';

const drawerWidth = 260;

const Layout: React.FC = () => {
  const { profile, user, signOut } = useAuth();
  const { hasAnyReportAccess } = useReportPermissions();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [brandName, setBrandName] = useState<string>('BaleStream');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [switchingOrg, setSwitchingOrg] = useState(false);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleLogout = async () => {
    try {
      await signOut();
      // Navigation will happen automatically via auth state change
      // But we can also navigate immediately for better UX
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Logout error:', error);
      // Even if logout fails, try to navigate away
      navigate('/login', { replace: true });
    }
  };

  // Fetch organizations for Super Administrators
  useEffect(() => {
    const loadOrganizations = async () => {
      if (!profile || profile.role !== 'Super Administrator') {
        return;
      }

      try {
        const response = await apiClient.get('/api/organizations');
        if (response.data?.success && response.data?.data) {
          setOrganizations(response.data.data);
        }
      } catch (error) {
        console.error('Error loading organizations:', error);
      }
    };

    loadOrganizations();
  }, [profile]);

  // Fetch brand name and logo from app_settings for user's organization
  useEffect(() => {
    const loadAppSettings = async () => {
      if (!profile) {
        return;
      }

      try {
        const response = await apiClient.get('/api/app-settings');
        if (response.data?.success && response.data?.data) {
          if (response.data.data.brand_name) {
            setBrandName(response.data.data.brand_name);
          }
          if (response.data.data.logo_url) {
            setLogoUrl(response.data.data.logo_url);
          }
        }
      } catch (error) {
        console.error('Error loading app settings:', error);
        // Keep defaults if fetch fails
      }
    };

    loadAppSettings();
  }, [profile]);

  // Handle organization switching for Super Administrators
  const handleOrganizationSwitch = async (newOrgId: string) => {
    if (!profile || profile.role !== 'Super Administrator' || switchingOrg) {
      return;
    }

    if (newOrgId === profile.organization_id) {
      return; // No change needed
    }

    setSwitchingOrg(true);
    try {
      // Update user's organization_id
      const response = await apiClient.patch('/api/users/me', {
        organization_id: newOrgId,
      });

      if (response.data?.success) {
        // Refresh the page to reload all data with the new organization context
        window.location.reload();
      } else {
        console.error('Failed to switch organization:', response.data?.error);
        alert('Failed to switch organization. Please try again.');
      }
    } catch (error: any) {
      console.error('Error switching organization:', error);
      alert(error.response?.data?.error?.message || 'Failed to switch organization. Please try again.');
    } finally {
      setSwitchingOrg(false);
    }
  };

  // Navigation items based on role
  // Organized into sections: Operations (Purchase/Sales), Views, Master Data, Settings
  const getNavItems = () => {
    const baseItems = [
      // Operations - Purchase
      { text: 'Purchase Deals', path: '/deals?type=purchase', icon: <DealsIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Inbound Shipments', path: '/shipments?direction=inbound', icon: <InboundShipmentsIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Receiving', path: '/receiving', icon: <ReceivingIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Bills', path: '/bills', icon: <BillsIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      
      // Operations - Sales
      { text: 'Sales Deals', path: '/deals?type=sale', icon: <DealsIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Sales Orders', path: '/sales', icon: <SalesIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Outbound Shipments', path: '/shipments?direction=outbound', icon: <ShipmentsIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Invoices', path: '/invoices', icon: <InvoiceIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Warehouse Staff', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
            
      // Views
      { text: 'Dashboard', path: '/dashboard', icon: <DashboardIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'views' },
      { text: 'Inventory', path: '/inventory', icon: <InventoryIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'views' },
      { text: 'Reports', path: '/reports', icon: <ReportsIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'views' },
      
      // Master Data
      { text: 'SKUs', path: '/skus', icon: <SKUsIcon />, roles: ['Administrator', 'Manager', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'masterData' },
      { text: 'FX Rates', path: '/settings/fx-rates', icon: <FXIcon />, roles: ['Administrator', 'Manager', 'Super Administrator', 'Accountant', 'Viewer'], isPlaceholder: false, section: 'masterData' },
      { text: 'Warehouses', path: '/warehouses', icon: <WarehouseIcon />, roles: ['Administrator', 'Manager', 'Super Administrator'], isPlaceholder: false, section: 'masterData' },
      { text: 'Companies', path: '/companies', icon: <BusinessIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'masterData' },
      
      // Settings
      { text: 'Settings', path: '/settings', icon: <SettingsIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'settings' },
    ];

    // If profile is not loaded yet, show at least Dashboard (available to all roles)
    if (!profile) {
      return [{ text: 'Dashboard', path: '/dashboard', icon: <DashboardIcon />, roles: [], isPlaceholder: true, section: 'views' }];
    }

    // Super administrators can see all menu items
    if (profile.role === 'Super Administrator') {
      return baseItems;
    }

    // Filter by role and report permissions
    return baseItems.filter(item => {
      // For Reports menu item, check database permissions only (ignore role array)
      if (item.path === '/reports') {
        return hasAnyReportAccess();
      }
      
      // For all other items, check role-based access
      if (!item.roles.includes(profile.role)) {
        return false;
      }
      
      return true;
    });
  };

  const navItems = getNavItems();
  
  // Group items by section
  const operationsItems = navItems.filter(item => item.section === 'operations');
  const viewsItems = navItems.filter(item => item.section === 'views');
  const masterDataItems = navItems.filter(item => item.section === 'masterData');
  const settingsItems = navItems.filter(item => item.section === 'settings');
  
  // Separate operations items into Purchase and Sales workflows
  const purchaseItems = operationsItems.filter(item => 
    item.text === 'Purchase Deals' || 
    item.text === 'Inbound Shipments' || 
    item.text === 'Receiving' || 
    item.text === 'Bills'
  );
  const salesItems = operationsItems.filter(item => 
    item.text === 'Sales Deals' || 
    item.text === 'Sales Orders' || 
    item.text === 'Outbound Shipments' || 
    item.text === 'Invoices'
  );
  const sharedOperationsItems = operationsItems.filter(item => 
    !purchaseItems.includes(item) && !salesItems.includes(item)
  );

  const renderNavItem = (item: any) => {
    // For Settings menu item, check if pathname starts with /settings
    const isSelected = item.path === '/settings' 
      ? location.pathname.startsWith('/settings')
      : location.pathname === item.path;
    
    return (
    <ListItem key={item.text} disablePadding>
      <ListItemButton
        selected={isSelected}
        onClick={() => {
          navigate(item.path);
          setMobileOpen(false);
        }}
        sx={{
          ...(item.isPlaceholder && {
            opacity: 0.5,
            color: 'text.disabled',
            '& .MuiListItemIcon-root': {
              color: 'text.disabled',
            },
            '&:hover': {
              opacity: 0.7,
              backgroundColor: 'action.hover',
            },
          }),
        }}
      >
        <ListItemIcon>{item.icon}</ListItemIcon>
        <ListItemText primary={item.text} />
      </ListItemButton>
    </ListItem>
    );
  };

  const drawer = (
    <Box>
      <Toolbar>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
          {/* BaleStream Text - Bold and Stylized */}
          <Typography
            variant="h5"
            component="div"
            sx={{
              fontWeight: 700,
              fontStyle: 'bold',
              letterSpacing: 1,
              background: 'linear-gradient(45deg, #1976d2 30%, #42a5f5 90%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              cursor: 'pointer',
              '&:hover': {
                opacity: 0.8,
              },
            }}
            onClick={() => navigate('/dashboard')}
          >
            BaleStream
          </Typography>
        </Box>
      </Toolbar>
      
      {/* Views Section */}
      {viewsItems.length > 0 && (
        <>
          <List>
            {viewsItems.map(renderNavItem)}
          </List>
          <Divider />
        </>
      )}
      
      {/* Operations Section - Purchase Workflow */}
      {purchaseItems.length > 0 && (
        <List>
          {purchaseItems.map(renderNavItem)}
        </List>
      )}
      
      {/* Divider between Purchase and Sales workflows */}
      {(purchaseItems.length > 0 && salesItems.length > 0) && <Divider />}
      
      {/* Operations Section - Sales Workflow */}
      {salesItems.length > 0 && (
        <List>
          {salesItems.map(renderNavItem)}
        </List>
      )}
      
      {/* Shared Operations Items (e.g., Bale Labels) */}
      {sharedOperationsItems.length > 0 && (
        <List>
          {sharedOperationsItems.map(renderNavItem)}
        </List>
      )}
      
      {/* Divider after Operations Section */}
      {operationsItems.length > 0 && <Divider />}
      
      {/* Master Data Section */}
      {masterDataItems.length > 0 && (
        <>
          <List>
            {masterDataItems.map(renderNavItem)}
          </List>
          <Divider />
        </>
      )}
      
      {/* Settings Section */}
      {settingsItems.length > 0 && (
        <List>
          {settingsItems.map(renderNavItem)}
        </List>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        sx={{
          width: { sm: `calc(100% - ${drawerWidth}px)` },
          ml: { sm: `${drawerWidth}px` },
        }}
      >
        <Toolbar sx={{ position: 'relative' }}>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { sm: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1 }}>
            {/* Logo Component - White background */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                px: 1.5,
                py: 0.75,
                bgcolor: 'white',
                borderRadius: 1,
                cursor: 'pointer',
                minWidth: 48,
                '&:hover': {
                  bgcolor: 'grey.50',
                },
              }}
              onClick={() => navigate('/dashboard')}
            >
              {logoUrl ? (
                <Box
                  component="img"
                  src={logoUrl}
                  alt={brandName}
                  sx={{
                    height: 24,
                    maxWidth: 120,
                    objectFit: 'contain',
                  }}
                  onError={(e) => {
                    // If image fails to load, hide it and show icon instead
                    (e.target as HTMLImageElement).style.display = 'none';
                    setLogoUrl(null);
                  }}
                />
              ) : (
                <StorefrontIcon
                  sx={{
                    fontSize: 24,
                    color: 'text.primary',
                  }}
                />
              )}
            </Box>

            {/* Brand Name Component - Black background */}
            {profile?.role === 'Super Administrator' ? (
              /* Organization Switcher Dropdown for Super Administrators */
              <FormControl
                sx={{
                  minWidth: { xs: 150, sm: 250 },
                  bgcolor: 'black',
                  borderRadius: 1,
                  '& .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'rgba(255, 255, 255, 0.23)',
                  },
                  '&:hover .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'rgba(255, 255, 255, 0.5)',
                  },
                  '& .Mui-focused .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'white',
                  },
                }}
                size="small"
              >
                <Select
                  value={profile?.organization_id || ''}
                  onChange={(e) => handleOrganizationSwitch(e.target.value)}
                  disabled={switchingOrg}
                  renderValue={(selected) => {
                    const selectedOrg = organizations.find((org) => org.id === selected);
                    if (!selectedOrg) return brandName;
                    const orgBrandName = selectedOrg.brand_name || selectedOrg.name;
                    return (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Typography
                          variant="body1"
                          noWrap
                          component="span"
                          sx={{
                            color: 'white',
                            fontWeight: 500,
                            maxWidth: { xs: 120, sm: 200 },
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {orgBrandName}
                        </Typography>
                        {!selectedOrg.is_active && (
                          <Typography
                            component="span"
                            sx={{
                              color: 'warning.main',
                              fontWeight: 600,
                              fontSize: '1.25rem',
                              flexShrink: 0,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            (INACTIVE)
                          </Typography>
                        )}
                      </Box>
                    );
                  }}
                  sx={{
                    color: 'white',
                    fontWeight: 500,
                    '& .MuiSelect-icon': {
                      color: 'white',
                    },
                    '& .MuiSelect-select': {
                      py: 0.75,
                      px: 1.5,
                    },
                  }}
                  MenuProps={{
                    PaperProps: {
                      sx: {
                        bgcolor: 'background.paper',
                        mt: 0.5,
                      },
                    },
                  }}
                >
                  {organizations.length === 0 ? (
                    <MenuItem value="" disabled>
                      <Typography variant="body2" color="text.secondary">
                        Loading organizations...
                      </Typography>
                    </MenuItem>
                  ) : (
                    organizations.map((org) => {
                      const orgBrandName = org.brand_name || org.name;
                      return (
                        <MenuItem key={org.id} value={org.id}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <Typography variant="body2" sx={{ fontWeight: 500 }}>
                              {orgBrandName}
                            </Typography>
                            {!org.is_active && (
                              <Typography
                                component="span"
                                sx={{
                                  color: 'warning.main',
                                  fontWeight: 600,
                                  fontSize: '0.75rem',
                                }}
                              >
                                (INACTIVE)
                              </Typography>
                            )}
                          </Box>
                        </MenuItem>
                      );
                    })
                  )}
                </Select>
              </FormControl>
            ) : (
              /* Regular Brand Name Display for Non-Super Administrators */
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  px: 1.5,
                  py: 0.75,
                  bgcolor: 'black',
                  borderRadius: 1,
                  cursor: 'pointer',
                  '&:hover': {
                    bgcolor: 'grey.900',
                  },
                }}
                onClick={() => navigate('/dashboard')}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                  <Typography
                    variant="body1"
                    noWrap
                    component="span"
                    sx={{
                      color: 'white',
                      fontWeight: 500,
                      maxWidth: { xs: 120, sm: 200 },
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {brandName}
                  </Typography>
                  {profile?.organization && !profile.organization.is_active && (
                    <Typography
                      component="span"
                      sx={{
                        color: 'warning.main',
                        fontWeight: 600,
                        fontSize: '1.25rem',
                        flexShrink: 0,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      (INACTIVE)
                    </Typography>
                  )}
                </Box>
              </Box>
            )}
          </Box>
          {/* TEST MODE Chip - Centered */}
          {profile?.test_mode_enabled && (
            <Box
              sx={{
                position: 'absolute',
                left: '45%',
                transform: 'translateX(-50%)',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Chip
                label="<< TEST MODE >>"
                size="medium"
                color="warning"
              />
            </Box>
          )}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {profile && (
              <>
                <Chip
                  label={profile.role?.toUpperCase() || 'USER'}
                  size="small"
                  color="secondary"
                />
                <Typography 
                  variant="body2" 
                  sx={{ 
                    display: { xs: 'none', sm: 'block' },
                    cursor: 'pointer',
                    '&:hover': { textDecoration: 'underline' }
                  }}
                  onClick={() => navigate('/settings/account')}
                  title="Personal Settings"
                >
                  {profile.first_name || profile.last_name 
                    ? [
                        profile.first_name || '',
                        profile.middle_initial ? `${profile.middle_initial}.` : '',
                        profile.last_name || ''
                      ].filter(Boolean).join(' ').trim()
                    : profile.full_name || user?.email}
                </Typography>
              </>
            )}
            {!profile && user && (
              <Typography variant="body2" sx={{ display: { xs: 'none', sm: 'block' } }}>
                {user.email}
              </Typography>
            )}
            <Tooltip title="Logout">
              <IconButton
                color="inherit"
                onClick={handleLogout}
                size="small"
                sx={{ ml: 1 }}
                aria-label="logout"
              >
                <LogoutIcon />
              </IconButton>
            </Tooltip>
          </Box>
        </Toolbar>
      </AppBar>
      <Box
        component="nav"
        sx={{ width: { sm: drawerWidth }, flexShrink: { sm: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true, // Better open performance on mobile.
          }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': { boxSizing: 'border-box', width: drawerWidth },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { sm: `calc(100% - ${drawerWidth}px)` },
        }}
      >
        <Toolbar />
        <Container maxWidth="xl">
          <Outlet />
        </Container>
      </Box>
    </Box>
  );
};

export default Layout;

