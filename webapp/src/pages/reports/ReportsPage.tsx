import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Grid,
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  TableChart as TableChartIcon,
  Assessment as AssessmentIcon,
  TrendingUp as TrendingUpIcon,
} from '@mui/icons-material';
import { useReportPermissions } from '../../hooks/useReportPermissions';

const ReportsPage: React.FC = () => {
  const navigate = useNavigate();
  const { canAccessReport, hasAnyReportAccess, loading } = useReportPermissions();

  const allReports = [
    {
      code: 'stock',
      title: 'Stock Report',
      description: 'View inventory by warehouse, category, SKU, and grade',
      icon: <TableChartIcon fontSize="large" />,
      path: '/reports/stock',
      color: 'primary',
    },
    {
      code: 'sales',
      title: 'Sales Report',
      description: 'Sales by customer and period with filtering options',
      icon: <AssessmentIcon fontSize="large" />,
      path: '/reports/sales',
      color: 'success',
    },
    {
      code: 'container_profit',
      title: 'Container Profit',
      description: 'Profit analysis for containers (sales vs landed cost)',
      icon: <TrendingUpIcon fontSize="large" />,
      path: '/reports/container-profit',
      color: 'warning',
    },
  ];

  // Filter reports based on permissions
  const reports = allReports.filter(report => canAccessReport(report.code));

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!hasAnyReportAccess()) {
    return (
      <Box>
        <Alert severity="error">
          You do not have permission to access any reports. Please contact your administrator.
        </Alert>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Reports
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Generate and export reports for inventory, sales, and profitability analysis
      </Typography>

      <Grid container spacing={3}>
        {reports.map((report) => (
          <Grid item xs={12} md={4} key={report.path}>
            <Card>
              <CardContent>
                <Box display="flex" alignItems="center" gap={2} mb={2}>
                  <Box sx={{ color: `${report.color}.main` }}>
                    {report.icon}
                  </Box>
                  <Typography variant="h6">
                    {report.title}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {report.description}
                </Typography>
              </CardContent>
              <CardActions>
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => navigate(report.path)}
                  fullWidth
                >
                  View Report
                </Button>
              </CardActions>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};

export default ReportsPage;

