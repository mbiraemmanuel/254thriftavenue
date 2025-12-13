import React from 'react';
import { Typography } from '@mui/material';

const BillsPage: React.FC = () => {
  return (
    <div>
      <Typography variant="h4" component="h1" gutterBottom>
        Bills
      </Typography>
      <Typography variant="body1">
        Bills management will be implemented here.
      </Typography>
    </div>
  );
};

export default BillsPage;

