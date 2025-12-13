import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  Card,
  CardContent,
  Grid,
  Chip,
  LinearProgress,
  Alert,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { CheckCircle as CheckCircleIcon } from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import ScanInput from '../../components/ScanInput';
import { Container } from '../../types/container';
import { SKU } from '../../types/sku';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

interface ReceivingStatus {
  container: Container;
  lots: Array<{
    id: string;
    sku_id: string;
    grade?: string | null;
    planned_bale_count: number;
    received_count: number;
    remaining: number;
    progress_percent: number;
  }>;
  summary: {
    total_planned: number;
    total_received: number;
    total_remaining: number;
    progress_percent: number;
  };
}

const ReceivingPage: React.FC = () => {
  const { profile } = useAuth();
  const [containers, setContainers] = useState<Container[]>([]);
  const [selectedContainerId, setSelectedContainerId] = useState<string>('');
  const [receivingStatus, setReceivingStatus] = useState<ReceivingStatus | null>(null);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);

  useEffect(() => {
    loadContainers();
    loadSKUs();
  }, []);

  useEffect(() => {
    if (selectedContainerId) {
      loadReceivingStatus();
      // Poll for updates every 2 seconds while receiving
      const interval = setInterval(() => {
        if (scanning) {
          loadReceivingStatus();
        }
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [selectedContainerId, scanning]);

  const loadContainers = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/api/containers');
      // Filter to only show containers that are in receiving or planned status
      const filtered = (response.data.data || []).filter(
        (c: Container) => c.status === 'receiving' || c.status === 'planned' || c.status === 'in_transit'
      );
      setContainers(filtered);
    } catch (error: any) {
      console.error('Error loading containers:', error);
      toast.error('Failed to load containers');
    } finally {
      setLoading(false);
    }
  };

  const loadSKUs = async () => {
    try {
      const response = await apiClient.get('/api/skus');
      setSkus(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading SKUs:', error);
    }
  };

  const loadReceivingStatus = async () => {
    if (!selectedContainerId) return;
    try {
      const response = await apiClient.get(`/api/receiving/container/${selectedContainerId}`);
      setReceivingStatus(response.data.data);
    } catch (error: any) {
      console.error('Error loading receiving status:', error);
      toast.error('Failed to load receiving status');
    }
  };

  const handleScan = async (barcode: string) => {
    if (!selectedContainerId) {
      toast.error('Please select a container first');
      return;
    }

    if (!profile?.default_warehouse_id) {
      toast.error('No default warehouse set for your profile');
      return;
    }

    setScanning(true);
    setLastScanned(barcode);

    try {
      const response = await apiClient.post('/api/receiving/scan', {
        bale_code: barcode,
        container_id: selectedContainerId,
        warehouse_id: profile.default_warehouse_id,
      });

      if (response.data.data.already_received) {
        toast.success('Bale already received', { icon: 'ℹ️' });
      } else {
        toast.success('Bale received successfully!');
      }

      // Reload status
      await loadReceivingStatus();
    } catch (error: any) {
      console.error('Error scanning bale:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to scan bale');
    } finally {
      setScanning(false);
    }
  };

  const handleContainerChange = (containerId: string) => {
    setSelectedContainerId(containerId);
    setReceivingStatus(null);
    if (containerId) {
      loadReceivingStatus();
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  const selectedContainer = containers.find(c => c.id === selectedContainerId);

  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>
        Receive Container
      </Typography>

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <FormControl fullWidth sx={{ mb: 2 }}>
                <InputLabel>Select Container</InputLabel>
                <Select
                  value={selectedContainerId}
                  onChange={(e) => handleContainerChange(e.target.value)}
                  label="Select Container"
                >
                  <MenuItem value="">None</MenuItem>
                  {containers.map((container) => (
                    <MenuItem key={container.id} value={container.id}>
                      {container.container_code} - {container.status}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {selectedContainer && (
                <Box>
                  <Typography variant="body2" color="text.secondary">
                    <strong>Status:</strong> {selectedContainer.status}
                  </Typography>
                  {selectedContainer.eta && (
                    <Typography variant="body2" color="text.secondary">
                      <strong>ETA:</strong> {new Date(selectedContainer.eta).toLocaleDateString()}
                    </Typography>
                  )}
                </Box>
              )}
            </CardContent>
          </Card>

          {selectedContainerId && (
            <Card sx={{ mt: 2 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Scan Bale
                </Typography>
                <ScanInput
                  onScan={handleScan}
                  disabled={!selectedContainerId || scanning}
                  placeholder="Scan barcode..."
                />
                {lastScanned && (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    Last scanned: <strong>{lastScanned}</strong>
                  </Alert>
                )}
              </CardContent>
            </Card>
          )}
        </Grid>

        <Grid item xs={12} md={8}>
          {receivingStatus ? (
            <Box>
              <Card sx={{ mb: 2 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Receiving Progress
                  </Typography>
                  <Box sx={{ mb: 2 }}>
                    <Box display="flex" justifyContent="space-between" mb={1}>
                      <Typography variant="body2">
                        {receivingStatus.summary.total_received} / {receivingStatus.summary.total_planned} bales
                      </Typography>
                      <Typography variant="body2" fontWeight="bold">
                        {receivingStatus.summary.progress_percent.toFixed(1)}%
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={receivingStatus.summary.progress_percent}
                      sx={{ height: 10, borderRadius: 5 }}
                    />
                  </Box>
                  <Box display="flex" gap={2}>
                    <Chip
                      label={`Remaining: ${receivingStatus.summary.total_remaining}`}
                      color={receivingStatus.summary.total_remaining > 0 ? 'warning' : 'success'}
                    />
                    {receivingStatus.summary.total_remaining === 0 && (
                      <Chip
                        icon={<CheckCircleIcon />}
                        label="Complete"
                        color="success"
                      />
                    )}
                  </Box>
                </CardContent>
              </Card>

              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>SKU</TableCell>
                      <TableCell>Grade</TableCell>
                      <TableCell>Planned</TableCell>
                      <TableCell>Received</TableCell>
                      <TableCell>Remaining</TableCell>
                      <TableCell>Progress</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {receivingStatus.lots.map((lot) => {
                      const sku = skus.find(s => s.id === lot.sku_id);
                      return (
                        <TableRow key={lot.id}>
                          <TableCell>
                            {sku ? `${sku.sku_code} - ${sku.name}` : 'Unknown SKU'}
                          </TableCell>
                          <TableCell>{lot.grade || '-'}</TableCell>
                          <TableCell>{lot.planned_bale_count}</TableCell>
                          <TableCell>
                            <Chip
                              label={lot.received_count}
                              color={lot.received_count === lot.planned_bale_count ? 'success' : 'default'}
                              size="small"
                            />
                          </TableCell>
                          <TableCell>
                            {lot.remaining > 0 ? (
                              <Chip label={lot.remaining} color="warning" size="small" />
                            ) : (
                              <Chip label="0" color="success" size="small" />
                            )}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box sx={{ width: 100, height: 8, backgroundColor: 'grey.300', borderRadius: 1, overflow: 'hidden' }}>
                                <Box
                                  sx={{
                                    width: `${Math.min(lot.progress_percent, 100)}%`,
                                    height: '100%',
                                    backgroundColor: lot.progress_percent >= 100 ? 'success.main' : 'primary.main',
                                  }}
                                />
                              </Box>
                              <Typography variant="caption">
                                {lot.progress_percent.toFixed(0)}%
                              </Typography>
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          ) : selectedContainerId ? (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
              <CircularProgress />
            </Box>
          ) : (
            <Alert severity="info">
              Please select a container to begin receiving
            </Alert>
          )}
        </Grid>
      </Grid>
    </Box>
  );
};

export default ReceivingPage;

