import React from 'react';
import { Typography } from '@mui/material';

const DashboardPage: React.FC = () => {
  return (
    <div>
      <Typography variant="h4" component="h1" gutterBottom>
        Dashboard
      </Typography>
      <Typography variant="body1">
        Welcome to 254 Thrift Avenue. Dashboard content will be added here.
      </Typography>
    </div>
  );
};

export default DashboardPage;

