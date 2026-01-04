import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  Alert,
} from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import AccountSettingsPage from './AccountSettingsPage';
import ReportsAccessPage from './ReportsAccessPage';
import UsersPage from './UsersPage';
import SystemSettingsPage from './SystemSettingsPage';
import GlobalSettingsPage from './GlobalSettingsPage';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`settings-tabpanel-${index}`}
      aria-labelledby={`settings-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
}

const SettingsPage: React.FC = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');

  // Define tabs with their access roles
  const tabs = [
    {
      label: 'Personal Settings',
      param: 'personal-settings',
      roles: ['Administrator', 'Manager', 'Warehouse Staff', 'Accountant', 'Viewer', 'Super Administrator'],
      index: 0,
    },
    {
      label: 'Reports Access',
      param: 'reports-access',
      roles: ['Administrator', 'Manager', 'Super Administrator'],
      index: 1,
    },
    {
      label: 'Manage Users',
      param: 'manage-users',
      roles: ['Administrator', 'Super Administrator'],
      index: 2,
    },
    {
      label: 'System Settings',
      param: 'system-settings',
      roles: ['Administrator', 'Manager', 'Super Administrator'],
      index: 3,
    },
    {
      label: 'Global Settings',
      param: 'global-settings',
      roles: ['Super Administrator'],
      index: 4,
    },
  ];

  // Filter tabs based on user role
  const availableTabs = tabs.filter(tab => 
    profile && tab.roles.includes(profile.role)
  );

  // Determine initial tab from URL param or default to first available tab
  // Returns the position in availableTabs array (0-based)
  const getInitialTabPosition = () => {
    if (tabParam) {
      const tabIndex = tabs.findIndex(tab => tab.param === tabParam);
      if (tabIndex !== -1) {
        const position = availableTabs.findIndex(tab => tab.index === tabIndex);
        if (position !== -1) {
          return position;
        }
      }
    }
    return 0; // Default to first available tab
  };

  const [currentTabPosition, setCurrentTabPosition] = useState(getInitialTabPosition());

  // Update tab when URL param or available tabs change
  useEffect(() => {
    const position = getInitialTabPosition();
    if (position !== currentTabPosition) {
      setCurrentTabPosition(position);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabParam, profile, availableTabs.length]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setCurrentTabPosition(newValue);
    // Update URL with tab parameter using the original tab index
    const selectedTab = availableTabs[newValue];
    if (selectedTab) {
      navigate(`/settings?tab=${selectedTab.param}`, { replace: true });
    }
  };

  if (!profile) {
    return (
      <Box>
        <Alert severity="error">
          Unable to load your profile. Please refresh the page.
        </Alert>
      </Box>
    );
  }

  if (availableTabs.length === 0) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access any settings.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Settings
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Manage your account settings and system configuration.
      </Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs 
          value={currentTabPosition} 
          onChange={handleTabChange} 
          aria-label="settings tabs"
          variant="scrollable"
          scrollButtons="auto"
        >
          {availableTabs.map((tab, position) => (
            <Tab 
              key={tab.index}
              label={tab.label} 
              id={`settings-tab-${tab.index}`} 
              aria-controls={`settings-tabpanel-${tab.index}`}
            />
          ))}
        </Tabs>
      </Box>

      {availableTabs.map((tab, position) => {
        const originalTab = tabs[tab.index];
        return (
          <TabPanel key={tab.index} value={currentTabPosition} index={position}>
            {originalTab.index === 0 && <AccountSettingsPage hideHeader={true} />}
            {originalTab.index === 1 && <ReportsAccessPage hideHeader={true} />}
            {originalTab.index === 2 && <UsersPage hideHeader={true} />}
            {originalTab.index === 3 && <SystemSettingsPage hideHeader={true} />}
            {originalTab.index === 4 && <GlobalSettingsPage hideHeader={true} />}
          </TabPanel>
        );
      })}
    </Box>
  );
};

export default SettingsPage;

