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
  Alert,
  Tooltip,
  Divider,
} from '@mui/material';
import {
    Dashboard as DashboardIcon,
    Business as BusinessIcon,
    ShoppingCart as DealsIcon,
    LocalShipping as ShipmentsIcon,
    Inventory as InventoryIcon,
    Receipt as BillsIcon,
    Category as SKUsIcon,
    Storage as ContainersIcon,
    Warehouse as WarehouseIcon,
    QrCodeScanner as ReceivingIcon,
    QrCodeScanner as BarcodeIcon,
    PointOfSale as SalesIcon,
    Assessment as ReportsIcon,
    Settings as SettingsIcon,
    TrendingUp as FXIcon,
    Logout as LogoutIcon,
    Menu as MenuIcon,
    Storefront as StorefrontIcon,
  } from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import apiClient from '../../services/apiClient';
import { AppSettings } from '../../types/appSettings';

const drawerWidth = 240;

const Layout: React.FC = () => {
  const { profile, user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [brandName, setBrandName] = useState<string>('BaleStream');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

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

  // Navigation items based on role
  // Organized into sections: Operations, Views, Master Data, Settings
  const getNavItems = () => {
    const baseItems = [
      // Operations
      { text: 'Containers', path: '/containers', icon: <ContainersIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Receiving', path: '/receiving', icon: <ReceivingIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Bale Labels', path: '/bales/labels', icon: <BarcodeIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Sales', path: '/sales', icon: <SalesIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Deals', path: '/deals', icon: <DealsIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Shipments', path: '/shipments', icon: <ShipmentsIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      { text: 'Bills', path: '/bills', icon: <BillsIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'operations' },
      
      // Views
      { text: 'Dashboard', path: '/dashboard', icon: <DashboardIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'views' },
      { text: 'Inventory', path: '/inventory', icon: <InventoryIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'views' },
      { text: 'Reports', path: '/reports', icon: <ReportsIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Super Administrator'], isPlaceholder: false, section: 'views' },
      
      // Master Data
      { text: 'SKUs', path: '/skus', icon: <SKUsIcon />, roles: ['Administrator', 'Manager', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'masterData' },
      { text: 'Warehouses', path: '/warehouses', icon: <WarehouseIcon />, roles: ['Administrator', 'Manager', 'Super Administrator'], isPlaceholder: false, section: 'masterData' },
      { text: 'Companies', path: '/companies', icon: <BusinessIcon />, roles: ['Administrator', 'Manager', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'masterData' },
      
      // Settings
      { text: 'FX Rates', path: '/settings/fx-rates', icon: <FXIcon />, roles: ['Administrator', 'Manager', 'Super Administrator'], isPlaceholder: false, section: 'settings' },
      { text: 'Personal Settings', path: '/settings/account', icon: <SettingsIcon />, roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'], isPlaceholder: false, section: 'settings' },
      { text: 'Manage Users', path: '/settings/users', icon: <SettingsIcon />, roles: ['Administrator', 'Super Administrator'], isPlaceholder: false, section: 'settings' },
      { text: 'System Settings', path: '/settings/system', icon: <SettingsIcon />, roles: ['Administrator', 'Manager', 'Super Administrator'], isPlaceholder: false, section: 'settings' },
      { text: 'Global Settings', path: '/settings/global', icon: <SettingsIcon />, roles: ['Super Administrator'], isPlaceholder: false, section: 'settings' },
    ];

    // If profile is not loaded yet, show at least Dashboard (available to all roles)
    if (!profile) {
      return [{ text: 'Dashboard', path: '/dashboard', icon: <DashboardIcon />, roles: [], isPlaceholder: true, section: 'views' }];
    }

    // Super administrators can see all menu items
    if (profile.role === 'Super Administrator') {
      return baseItems;
    }

    return baseItems.filter(item => item.roles.includes(profile.role));
  };

  const navItems = getNavItems();
  
  // Group items by section
  const operationsItems = navItems.filter(item => item.section === 'operations');
  const viewsItems = navItems.filter(item => item.section === 'views');
  const masterDataItems = navItems.filter(item => item.section === 'masterData');
  const settingsItems = navItems.filter(item => item.section === 'settings');

  const renderNavItem = (item: any) => (
    <ListItem key={item.text} disablePadding>
      <ListItemButton
        selected={location.pathname === item.path}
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
      
      {/* Operations Section */}
      {operationsItems.length > 0 && (
        <>
          <List>
            {operationsItems.map(renderNavItem)}
          </List>
          <Divider />
        </>
      )}
      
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
        <Toolbar>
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
              <Typography
                variant="body1"
                noWrap
                component="div"
                sx={{
                  color: 'white',
                  fontWeight: 500,
                  maxWidth: { xs: 150, sm: 250 },
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {brandName}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {profile && (
              <>
                <Chip
                  label={profile.role?.toUpperCase() || 'USER'}
                  size="small"
                  color="secondary"
                />
                {profile.test_mode_enabled && (
                  <Chip
                    label="TEST MODE"
                    size="small"
                    color="warning"
                  />
                )}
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
        {profile?.test_mode_enabled && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <strong>Test Mode Enabled:</strong> You are viewing and creating test data only.
          </Alert>
        )}
        <Container maxWidth="lg">
          <Outlet />
        </Container>
      </Box>
    </Box>
  );
};

export default Layout;

