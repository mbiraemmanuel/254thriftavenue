import React from 'react';
import { Typography } from '@mui/material';

const InventoryPage: React.FC = () => {
  return (
    <div>
      <Typography variant="h4" component="h1" gutterBottom>
        Inventory
      </Typography>
      <Typography variant="body1">
        Inventory management will be implemented here.
      </Typography>
    </div>
  );
};

export default InventoryPage;

