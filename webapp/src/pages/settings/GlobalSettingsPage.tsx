import React, { useState } from 'react';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  CircularProgress,
  Alert,
} from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';
import OrganizationsTab from './globalSettings/OrganizationsTab';
import CurrenciesTab from './globalSettings/CurrenciesTab';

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
      id={`global-settings-tabpanel-${index}`}
      aria-labelledby={`global-settings-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
}

interface GlobalSettingsPageProps {
  hideHeader?: boolean;
}

const GlobalSettingsPage: React.FC<GlobalSettingsPageProps> = ({ hideHeader = false }) => {
  const { profile } = useAuth();
  const [currentTab, setCurrentTab] = useState(0);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setCurrentTab(newValue);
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

  return (
    <Box>
      {!hideHeader && (
        <>
          <Typography variant="h4" component="h1" gutterBottom>
            Global Settings
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Manage global settings that apply across all organizations.
          </Typography>
        </>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={currentTab} onChange={handleTabChange} aria-label="global settings tabs">
          <Tab label="Manage Organizations" id="global-settings-tab-0" aria-controls="global-settings-tabpanel-0" />
          <Tab label="Manage Currencies" id="global-settings-tab-1" aria-controls="global-settings-tabpanel-1" />
        </Tabs>
      </Box>

      <TabPanel value={currentTab} index={0}>
        <OrganizationsTab />
      </TabPanel>

      <TabPanel value={currentTab} index={1}>
        <CurrenciesTab />
      </TabPanel>
    </Box>
  );
};

export default GlobalSettingsPage;

