import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Paper,
  Typography,
  Chip,
  CircularProgress,
  Grid,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  IconButton,
  Divider,
} from '@mui/material';
import {
  ArrowBack as ArrowBackIcon,
  Add as AddIcon,
  Edit as EditIcon,
  QrCodeScanner as QrCodeScannerIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { ContainerWithLots, ContainerSKULot, ContainerStatus, CONTAINER_STATUSES, CURRENCIES } from '../../types/container';
import { SKU, SKU_GRADES } from '../../types/sku';
import toast from 'react-hot-toast';

const ContainerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [container, setContainer] = useState<ContainerWithLots | null>(null);
  const [skus, setSkus] = useState<SKU[]>([]);
  const [loading, setLoading] = useState(true);
  const [openLotDialog, setOpenLotDialog] = useState(false);
  const [generatingBales, setGeneratingBales] = useState(false);
  const [balesGenerated, setBalesGenerated] = useState(false);
  const [lotFormData, setLotFormData] = useState({
    sku_id: '',
    grade: '' as string,
    planned_bale_count: '',
    planned_unit_price_amount: '',
    planned_unit_price_currency: 'USD' as const,
    notes: '',
  });

  useEffect(() => {
    if (id) {
      loadContainer();
      loadSKUs();
    }
  }, [id]);

  const loadContainer = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await apiClient.get(`/api/containers/${id}`);
      setContainer(response.data.data);
      
      // Check if bales exist by trying to generate (will fail if they exist)
      // We'll set this based on actual_bale_count for now
      const totalActual = response.data.data.lots?.reduce(
        (sum: number, lot: any) => sum + (lot.actual_bale_count || 0),
        0
      ) || 0;
      setBalesGenerated(totalActual > 0);
    } catch (error: any) {
      console.error('Error loading container:', error);
      toast.error('Failed to load container');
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

  const handleOpenLotDialog = () => {
    setLotFormData({
      sku_id: '',
      grade: '',
      planned_bale_count: '',
      planned_unit_price_amount: '',
      planned_unit_price_currency: 'USD',
      notes: '',
    });
    setOpenLotDialog(true);
  };

  const handleCloseLotDialog = () => {
    setOpenLotDialog(false);
  };

  const handleAddLot = async () => {
    if (!id) return;
    try {
      if (!lotFormData.sku_id || !lotFormData.planned_bale_count) {
        toast.error('SKU and planned bale count are required');
        return;
      }

      const payload = {
        ...lotFormData,
        planned_bale_count: parseInt(lotFormData.planned_bale_count),
        planned_unit_price_amount: lotFormData.planned_unit_price_amount ? parseFloat(lotFormData.planned_unit_price_amount) : undefined,
        grade: lotFormData.grade || undefined,
        notes: lotFormData.notes || undefined,
      };

      await apiClient.post(`/api/containers/${id}/lots`, payload);
      toast.success('Container lot added successfully');
      handleCloseLotDialog();
      loadContainer();
    } catch (error: any) {
      console.error('Error adding container lot:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to add container lot');
    }
  };

  const handleGenerateBales = async () => {
    if (!id) return;
    if (!container?.warehouse_id) {
      toast.error('Container must have a warehouse assigned');
      return;
    }
    if (!container.lots || container.lots.length === 0) {
      toast.error('Container must have at least one lot');
      return;
    }

    try {
      setGeneratingBales(true);
      const response = await apiClient.post(`/api/containers/${id}/generate-bales`);
      toast.success(response.data.data.message || 'Bales generated successfully!');
      setBalesGenerated(true);
      loadContainer();
    } catch (error: any) {
      console.error('Error generating bales:', error);
      toast.error(error.response?.data?.error?.message || 'Failed to generate bales');
    } finally {
      setGeneratingBales(false);
    }
  };

  const getStatusColor = (status: ContainerStatus) => {
    switch (status) {
      case 'planned':
        return 'default';
      case 'in_transit':
        return 'info';
      case 'receiving':
        return 'warning';
      case 'received':
        return 'success';
      case 'closed':
        return 'secondary';
      default:
        return 'default';
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!container) {
    return (
      <Box>
        <Typography variant="h6" color="error">
          Container not found
        </Typography>
        <Button onClick={() => navigate('/containers')} startIcon={<ArrowBackIcon />}>
          Back to Containers
        </Button>
      </Box>
    );
  }

  const totalPlannedBales = container.lots?.reduce((sum, lot) => sum + lot.planned_bale_count, 0) || 0;
  const totalActualBales = container.lots?.reduce((sum, lot) => sum + (lot.actual_bale_count || 0), 0) || 0;

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={3}>
        <IconButton onClick={() => navigate('/containers')}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h4" component="h1">
          {container.container_code}
        </Typography>
        <Chip
          label={CONTAINER_STATUSES.find(s => s.value === container.status)?.label || container.status}
          color={getStatusColor(container.status)}
        />
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Container Details
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="body2">
                  <strong>Code:</strong> {container.container_code}
                </Typography>
                <Typography variant="body2">
                  <strong>Status:</strong>{' '}
                  {CONTAINER_STATUSES.find(s => s.value === container.status)?.label || container.status}
                </Typography>
                {container.eta && (
                  <Typography variant="body2">
                    <strong>ETA:</strong> {new Date(container.eta).toLocaleDateString()}
                  </Typography>
                )}
                {container.arrival_date && (
                  <Typography variant="body2">
                    <strong>Arrival Date:</strong> {new Date(container.arrival_date).toLocaleDateString()}
                  </Typography>
                )}
                {container.total_landed_cost_reporting && (
                  <Typography variant="body2">
                    <strong>Total Landed Cost:</strong>{' '}
                    {container.total_landed_cost_reporting.toLocaleString()} USD
                  </Typography>
                )}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Summary
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="body2">
                  <strong>Total Lots:</strong> {container.lots?.length || 0}
                </Typography>
                <Typography variant="body2">
                  <strong>Planned Bales:</strong> {totalPlannedBales}
                </Typography>
                <Typography variant="body2">
                  <strong>Actual Bales:</strong> {totalActualBales}
                </Typography>
                <Typography variant="body2">
                  <strong>Remaining:</strong> {totalPlannedBales - totalActualBales}
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Paper>
            <Box p={2} display="flex" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">Container Lots</Typography>
              <Box display="flex" gap={2}>
                {!balesGenerated && container.lots && container.lots.length > 0 && (
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<QrCodeScannerIcon />}
                    onClick={handleGenerateBales}
                    disabled={generatingBales || !container.warehouse_id}
                  >
                    {generatingBales ? 'Generating...' : 'Generate Bale Labels'}
                  </Button>
                )}
                {balesGenerated && (
                  <Chip
                    label="Bales Generated"
                    color="success"
                    sx={{ alignSelf: 'center' }}
                  />
                )}
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={handleOpenLotDialog}
                  size="small"
                >
                  Add Lot
                </Button>
              </Box>
            </Box>
            <Divider />
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>SKU</TableCell>
                    <TableCell>Grade</TableCell>
                    <TableCell>Planned Bales</TableCell>
                    <TableCell>Actual Bales</TableCell>
                    <TableCell>Unit Price</TableCell>
                    <TableCell>Progress</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {!container.lots || container.lots.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} align="center">
                        <Typography variant="body2" color="text.secondary">
                          No lots added yet. Add your first lot to get started.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    container.lots.map((lot) => {
                      const sku = skus.find(s => s.id === lot.sku_id);
                      const progress = lot.planned_bale_count > 0
                        ? ((lot.actual_bale_count || 0) / lot.planned_bale_count) * 100
                        : 0;

                      return (
                        <TableRow key={lot.id}>
                          <TableCell>
                            {sku ? `${sku.sku_code} - ${sku.name}` : 'Unknown SKU'}
                          </TableCell>
                          <TableCell>
                            {lot.grade
                              ? SKU_GRADES.find(g => g.value === lot.grade)?.label || lot.grade
                              : '-'}
                          </TableCell>
                          <TableCell>{lot.planned_bale_count}</TableCell>
                          <TableCell>{lot.actual_bale_count || 0}</TableCell>
                          <TableCell>
                            {lot.planned_unit_price_amount && lot.planned_unit_price_currency
                              ? `${lot.planned_unit_price_amount.toLocaleString()} ${lot.planned_unit_price_currency}`
                              : '-'}
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box
                                sx={{
                                  width: 100,
                                  height: 8,
                                  backgroundColor: 'grey.300',
                                  borderRadius: 1,
                                  overflow: 'hidden',
                                }}
                              >
                                <Box
                                  sx={{
                                    width: `${Math.min(progress, 100)}%`,
                                    height: '100%',
                                    backgroundColor: progress >= 100 ? 'success.main' : 'primary.main',
                                  }}
                                />
                              </Box>
                              <Typography variant="caption">
                                {progress.toFixed(0)}%
                              </Typography>
                            </Box>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={openLotDialog} onClose={handleCloseLotDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Add Container Lot</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="SKU"
              value={lotFormData.sku_id}
              onChange={(e) => setLotFormData({ ...lotFormData, sku_id: e.target.value })}
              select
              required
              fullWidth
            >
              {skus.map((sku) => (
                <MenuItem key={sku.id} value={sku.id}>
                  {sku.sku_code} - {sku.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Grade"
              value={lotFormData.grade}
              onChange={(e) => setLotFormData({ ...lotFormData, grade: e.target.value })}
              select
              fullWidth
            >
              <MenuItem value="">None</MenuItem>
              {SKU_GRADES.map((grade) => (
                <MenuItem key={grade.value} value={grade.value}>
                  {grade.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Planned Bale Count"
              type="number"
              value={lotFormData.planned_bale_count}
              onChange={(e) => setLotFormData({ ...lotFormData, planned_bale_count: e.target.value })}
              required
              fullWidth
            />
            <TextField
              label="Unit Price Amount"
              type="number"
              value={lotFormData.planned_unit_price_amount}
              onChange={(e) => setLotFormData({ ...lotFormData, planned_unit_price_amount: e.target.value })}
              fullWidth
            />
            <TextField
              label="Unit Price Currency"
              value={lotFormData.planned_unit_price_currency}
              onChange={(e) => setLotFormData({ ...lotFormData, planned_unit_price_currency: e.target.value as any })}
              select
              fullWidth
            >
              {CURRENCIES.map((curr) => (
                <MenuItem key={curr.value} value={curr.value}>
                  {curr.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Notes"
              value={lotFormData.notes}
              onChange={(e) => setLotFormData({ ...lotFormData, notes: e.target.value })}
              multiline
              rows={3}
              fullWidth
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseLotDialog}>Cancel</Button>
          <Button onClick={handleAddLot} variant="contained">
            Add Lot
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ContainerDetailPage;

