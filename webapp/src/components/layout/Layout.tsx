import React from 'react';
import { Outlet } from 'react-router-dom';
import { AppBar, Toolbar, Typography, Container } from '@mui/material';
import { useAuth } from '../../contexts/AuthContext';

const Layout: React.FC = () => {
  const { profile } = useAuth();

  return (
    <div>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            254 Thrift Avenue
          </Typography>
          {profile && (
            <Typography variant="body2">
              {profile.full_name || profile.email}
            </Typography>
          )}
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Outlet />
      </Container>
    </div>
  );
};

export default Layout;

