import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  IconButton,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
  Alert,
  FormControl,
  InputLabel,
  Select,
  Switch,
  FormControlLabel,
  Tabs,
  Tab,
  Grid,
  Divider,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Person as PersonIcon,
  Phone as PhoneIcon,
  Email as EmailIcon,
} from '@mui/icons-material';
import apiClient from '../../services/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import {
  Company,
  Contact,
  CreateCompanyRequest,
  UpdateCompanyRequest,
  CreateContactRequest,
  CURRENCIES,
} from '../../types/company';
import { exportToCSV, exportToExcel } from '../../utils/export';
import toast from 'react-hot-toast';

const CompaniesPage: React.FC = () => {
  const { profile } = useAuth();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [openCompanyDialog, setOpenCompanyDialog] = useState(false);
  const [openContactDialog, setOpenContactDialog] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [tabValue, setTabValue] = useState(0);
  const [filters, setFilters] = useState({
    is_supplier: '',
    is_buyer: '',
    is_active: '',
  });

  const [companyFormData, setCompanyFormData] = useState<CreateCompanyRequest>({
    name: '',
    is_supplier: false,
    is_buyer: false,
    is_vendor: false,
    is_logistics: false,
    is_internal: false,
    phone: '',
    email: '',
    whatsapp: '',
    website: '',
    address: '',
    city: '',
    country: '',
    default_currency: 'USD',
    is_active: true,
  });

  const [contactFormData, setContactFormData] = useState<CreateContactRequest>({
    full_name: '',
    role_title: '',
    phone: '',
    whatsapp: '',
    email: '',
    is_primary: false,
    is_active: true,
  });

  const canEdit = profile?.role === 'Administrator' || profile?.role === 'Manager';

  useEffect(() => {
    loadCompanies();
  }, [filters]);

  const loadCompanies = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.is_supplier !== '') params.append('is_supplier', filters.is_supplier);
      if (filters.is_buyer !== '') params.append('is_buyer', filters.is_buyer);
      if (filters.is_active !== '') params.append('is_active', filters.is_active);

      const response = await apiClient.get(`/api/companies?${params.toString()}`);
      setCompanies(response.data.data || []);
    } catch (error: any) {
      console.error('Error loading companies:', error);
      toast.error('Failed to load companies');
    } finally {
      setLoading(false);
    }
  };

  const loadCompanyDetails = async (companyId: string) => {
    try {
      const response = await apiClient.get(`/api/companies/${companyId}`);
      return response.data.data;
    } catch (error: any) {
      console.error('Error loading company details:', error);
      toast.error('Failed to load company details');
      return null;
    }
  };

  const handleOpenCompanyDialog = async (company?: Company) => {
    if (company) {
      const fullCompany = await loadCompanyDetails(company.id);
      setEditingCompany(fullCompany || company);
      setCompanyFormData({
        name: company.name,
        is_supplier: company.is_supplier || false,
        is_buyer: company.is_buyer || false,
        is_vendor: company.is_vendor || false,
        is_logistics: company.is_logistics || false,
        is_internal: company.is_internal || false,
        phone: company.phone || '',
        email: company.email || '',
        whatsapp: company.whatsapp || '',
        website: company.website || '',
        address: company.address || '',
        city: company.city || '',
        country: company.country || '',
        default_currency: company.default_currency || 'USD',
        is_active: company.is_active,
      });
    } else {
      setEditingCompany(null);
      setCompanyFormData({
        name: '',
        is_supplier: false,
        is_buyer: false,
        is_vendor: false,
        is_logistics: false,
        is_internal: false,
        phone: '',
        email: '',
        whatsapp: '',
        website: '',
        address: '',
        city: '',
        country: '',
        default_currency: 'USD',
        is_active: true,
      });
    }
    setOpenCompanyDialog(true);
  };

  const handleCloseCompanyDialog = () => {
    setOpenCompanyDialog(false);
    setEditingCompany(null);
  };

  const handleSubmitCompany = async () => {
    try {
      if (editingCompany) {
        await apiClient.patch(`/api/companies/${editingCompany.id}`, companyFormData);
        toast.success('Company updated successfully');
      } else {
        await apiClient.post('/api/companies', companyFormData);
        toast.success('Company created successfully');
      }
      handleCloseCompanyDialog();
      loadCompanies();
    } catch (error: any) {
      console.error('Error saving company:', error);
      toast.error(error.response?.data?.error || 'Failed to save company');
    }
  };

  const handleDeleteCompany = async (company: Company) => {
    if (!window.confirm(`Are you sure you want to delete ${company.name}?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/companies/${company.id}`);
      toast.success('Company deleted successfully');
      loadCompanies();
    } catch (error: any) {
      console.error('Error deleting company:', error);
      toast.error(error.response?.data?.error || 'Failed to delete company');
    }
  };

  const handleViewCompany = async (company: Company) => {
    const fullCompany = await loadCompanyDetails(company.id);
    if (fullCompany) {
      setSelectedCompany(fullCompany);
      setTabValue(0);
    }
  };

  const handleOpenContactDialog = (contact?: Contact) => {
    if (contact) {
      setEditingContact(contact);
      setContactFormData({
        full_name: contact.full_name,
        role_title: contact.role_title || '',
        phone: contact.phone || '',
        whatsapp: contact.whatsapp || '',
        email: contact.email || '',
        is_primary: contact.is_primary,
        is_active: contact.is_active,
      });
    } else {
      setEditingContact(null);
      setContactFormData({
        full_name: '',
        role_title: '',
        phone: '',
        whatsapp: '',
        email: '',
        is_primary: false,
        is_active: true,
      });
    }
    setOpenContactDialog(true);
  };

  const handleCloseContactDialog = () => {
    setOpenContactDialog(false);
    setEditingContact(null);
  };

  const handleSubmitContact = async () => {
    if (!selectedCompany) return;

    try {
      if (editingContact) {
        await apiClient.patch(
          `/api/companies/${selectedCompany.id}/contacts/${editingContact.id}`,
          contactFormData
        );
        toast.success('Contact updated successfully');
      } else {
        await apiClient.post(`/api/companies/${selectedCompany.id}/contacts`, contactFormData);
        toast.success('Contact added successfully');
      }
      handleCloseContactDialog();
      const updatedCompany = await loadCompanyDetails(selectedCompany.id);
      if (updatedCompany) {
        setSelectedCompany(updatedCompany);
      }
    } catch (error: any) {
      console.error('Error saving contact:', error);
      toast.error(error.response?.data?.error || 'Failed to save contact');
    }
  };

  const handleDeleteContact = async (contact: Contact) => {
    if (!selectedCompany) return;
    if (!window.confirm(`Are you sure you want to delete ${contact.full_name}?`)) {
      return;
    }

    try {
      await apiClient.delete(`/api/companies/${selectedCompany.id}/contacts/${contact.id}`);
      toast.success('Contact deleted successfully');
      const updatedCompany = await loadCompanyDetails(selectedCompany.id);
      if (updatedCompany) {
        setSelectedCompany(updatedCompany);
      }
    } catch (error: any) {
      console.error('Error deleting contact:', error);
      toast.error(error.response?.data?.error || 'Failed to delete contact');
    }
  };

  const getCompanyTypes = (company: Company): string => {
    const types: string[] = [];
    if (company.is_supplier) types.push('Supplier');
    if (company.is_buyer) types.push('Buyer');
    if (company.is_vendor) types.push('Vendor');
    if (company.is_logistics) types.push('Logistics');
    if (company.is_internal) types.push('Internal');
    return types.length > 0 ? types.join(', ') : 'None';
  };

  const handleExportCSV = () => {
    const headers = ['Name', 'Types', 'Phone', 'Email', 'City', 'Country', 'Status'];
    const rows = companies.map(company => [
      company.name,
      getCompanyTypes(company),
      company.phone || 'N/A',
      company.email || 'N/A',
      company.city || 'N/A',
      company.country || 'N/A',
      company.is_active ? 'Active' : 'Inactive',
    ]);
    exportToCSV(headers, rows, 'companies');
  };

  const handleExportExcel = () => {
    const headers = ['Name', 'Types', 'Phone', 'Email', 'City', 'Country', 'Status'];
    const rows = companies.map(company => [
      company.name,
      getCompanyTypes(company),
      company.phone || 'N/A',
      company.email || 'N/A',
      company.city || 'N/A',
      company.country || 'N/A',
      company.is_active ? 'Active' : 'Inactive',
    ]);
    exportToExcel(headers, rows, 'companies');
  };

  if (selectedCompany) {
    return (
      <Box>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4" component="h1">
            {selectedCompany.name}
          </Typography>
          <Box>
            <Button
              variant="outlined"
              onClick={() => setSelectedCompany(null)}
              sx={{ mr: 1 }}
            >
              Back to List
            </Button>
            {canEdit && (
              <Button
                variant="contained"
                startIcon={<EditIcon />}
                onClick={() => {
                  setSelectedCompany(null);
                  handleOpenCompanyDialog(selectedCompany);
                }}
              >
                Edit Company
              </Button>
            )}
          </Box>
        </Box>

        <Paper sx={{ p: 3, mb: 3 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Company Roles</Typography>
              <Box display="flex" gap={0.5} flexWrap="wrap" sx={{ mt: 0.5 }}>
                {selectedCompany.is_supplier && <Chip label="Supplier" size="small" color="primary" />}
                {selectedCompany.is_buyer && <Chip label="Buyer" size="small" color="secondary" />}
                {selectedCompany.is_vendor && <Chip label="Vendor" size="small" />}
                {selectedCompany.is_logistics && <Chip label="Logistics" size="small" />}
                {selectedCompany.is_internal && <Chip label="Internal" size="small" />}
                {!selectedCompany.is_supplier && !selectedCompany.is_buyer && !selectedCompany.is_vendor && !selectedCompany.is_logistics && !selectedCompany.is_internal && (
                  <Chip label="None" size="small" variant="outlined" />
                )}
              </Box>
            </Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="subtitle2" color="text.secondary">Status</Typography>
              <Chip
                label={selectedCompany.is_active ? 'Active' : 'Inactive'}
                color={selectedCompany.is_active ? 'success' : 'default'}
                size="small"
              />
            </Grid>
            {selectedCompany.phone && (
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">Phone</Typography>
                <Typography variant="body1">{selectedCompany.phone}</Typography>
              </Grid>
            )}
            {selectedCompany.email && (
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">Email</Typography>
                <Typography variant="body1">{selectedCompany.email}</Typography>
              </Grid>
            )}
            {selectedCompany.address && (
              <Grid item xs={12}>
                <Typography variant="subtitle2" color="text.secondary">Address</Typography>
                <Typography variant="body1">
                  {selectedCompany.address}
                  {selectedCompany.city && `, ${selectedCompany.city}`}
                  {selectedCompany.country && `, ${selectedCompany.country}`}
                </Typography>
              </Grid>
            )}
          </Grid>
        </Paper>

        <Paper>
          <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tabValue} onChange={(_, newValue) => setTabValue(newValue)}>
              <Tab label="Contacts" />
            </Tabs>
          </Box>
          <Box sx={{ p: 3 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Contacts</Typography>
              {canEdit && (
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => handleOpenContactDialog()}
                >
                  Add Contact
                </Button>
              )}
            </Box>
            {selectedCompany.contacts && selectedCompany.contacts.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Role</TableCell>
                      <TableCell>Phone</TableCell>
                      <TableCell>Email</TableCell>
                      <TableCell>Primary</TableCell>
                      <TableCell>Status</TableCell>
                      {canEdit && <TableCell>Actions</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {selectedCompany.contacts.map((contact) => (
                      <TableRow key={contact.id}>
                        <TableCell>{contact.full_name}</TableCell>
                        <TableCell>{contact.role_title || 'N/A'}</TableCell>
                        <TableCell>{contact.phone || 'N/A'}</TableCell>
                        <TableCell>{contact.email || 'N/A'}</TableCell>
                        <TableCell>
                          {contact.is_primary && <Chip label="Primary" size="small" color="primary" />}
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={contact.is_active ? 'Active' : 'Inactive'}
                            size="small"
                            color={contact.is_active ? 'success' : 'default'}
                          />
                        </TableCell>
                        {canEdit && (
                          <TableCell>
                            <IconButton
                              size="small"
                              onClick={() => handleOpenContactDialog(contact)}
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => handleDeleteContact(contact)}
                              color="error"
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No contacts found. {canEdit && 'Add a contact to get started.'}
              </Typography>
            )}
          </Box>
        </Paper>

        {/*Contact Dialog*/}
        <Dialog open={openContactDialog} onClose={handleCloseContactDialog} maxWidth="sm" fullWidth>
          <DialogTitle>{editingContact ? 'Edit Contact' : 'Add Contact'}</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Full Name *"
                  value={contactFormData.full_name}
                  onChange={(e) => setContactFormData({ ...contactFormData, full_name: e.target.value })}
                  required
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Role/Title"
                  value={contactFormData.role_title}
                  onChange={(e) => setContactFormData({ ...contactFormData, role_title: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="Phone"
                  value={contactFormData.phone}
                  onChange={(e) => setContactFormData({ ...contactFormData, phone: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label="WhatsApp"
                  value={contactFormData.whatsapp}
                  onChange={(e) => setContactFormData({ ...contactFormData, whatsapp: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Email"
                  type="email"
                  value={contactFormData.email}
                  onChange={(e) => setContactFormData({ ...contactFormData, email: e.target.value })}
                />
              </Grid>
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={contactFormData.is_primary}
                      onChange={(e) => setContactFormData({ ...contactFormData, is_primary: e.target.checked })}
                    />
                  }
                  label="Primary Contact"
                />
              </Grid>
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={contactFormData.is_active}
                      onChange={(e) => setContactFormData({ ...contactFormData, is_active: e.target.checked })}
                    />
                  }
                  label="Active"
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseContactDialog}>Cancel</Button>
            <Button onClick={handleSubmitContact} variant="contained" disabled={!contactFormData.full_name}>
              {editingContact ? 'Update' : 'Add'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  }

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Companies
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleExportCSV}
            sx={{ mr: 1 }}
          >
            Export CSV
          </Button>
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleExportExcel}
            sx={{ mr: 1 }}
          >
            Export Excel
          </Button>
          {canEdit && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => handleOpenCompanyDialog()}
            >
              Add Company
            </Button>
          )}
        </Box>
      </Box>

      {/*Filters*/}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Supplier</InputLabel>
              <Select
                value={filters.is_supplier}
                label="Supplier"
                onChange={(e) => setFilters({ ...filters, is_supplier: e.target.value })}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Buyer</InputLabel>
              <Select
                value={filters.is_buyer}
                label="Buyer"
                onChange={(e) => setFilters({ ...filters, is_buyer: e.target.value })}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="true">Yes</MenuItem>
                <MenuItem value="false">No</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.is_active}
                label="Status"
                onChange={(e) => setFilters({ ...filters, is_active: e.target.value })}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="true">Active</MenuItem>
                <MenuItem value="false">Inactive</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/*Companies Table*/}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Phone</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>City</TableCell>
              <TableCell>Country</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <CircularProgress />
                </TableCell>
              </TableRow>
            ) : companies.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Typography variant="body2" color="text.secondary">
                    No companies found
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              companies.map((company) => (
                <TableRow key={company.id}>
                  <TableCell>{company.name}</TableCell>
                  <TableCell>
                    <Box display="flex" gap={0.5} flexWrap="wrap">
                      {company.is_supplier && <Chip label="Supplier" size="small" color="primary" />}
                      {company.is_buyer && <Chip label="Buyer" size="small" color="secondary" />}
                      {company.is_vendor && <Chip label="Vendor" size="small" />}
                      {company.is_logistics && <Chip label="Logistics" size="small" />}
                      {company.is_internal && <Chip label="Internal" size="small" />}
                      {!company.is_supplier && !company.is_buyer && !company.is_vendor && !company.is_logistics && !company.is_internal && (
                        <Chip label="None" size="small" variant="outlined" />
                      )}
                    </Box>
                  </TableCell>
                  <TableCell>{company.phone || 'N/A'}</TableCell>
                  <TableCell>{company.email || 'N/A'}</TableCell>
                  <TableCell>{company.city || 'N/A'}</TableCell>
                  <TableCell>{company.country || 'N/A'}</TableCell>
                  <TableCell>
                    <Chip
                      label={company.is_active ? 'Active' : 'Inactive'}
                      size="small"
                      color={company.is_active ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <IconButton
                      size="small"
                      onClick={() => handleViewCompany(company)}
                      title="View Details"
                    >
                      <ViewIcon fontSize="small" />
                    </IconButton>
                    {canEdit && (
                      <>
                        <IconButton
                          size="small"
                          onClick={() => handleOpenCompanyDialog(company)}
                          title="Edit"
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteCompany(company)}
                          color="error"
                          title="Delete"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/*Company Dialog*/}
      <Dialog open={openCompanyDialog} onClose={handleCloseCompanyDialog} maxWidth="md" fullWidth>
        <DialogTitle>{editingCompany ? 'Edit Company' : 'Add Company'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Company Name *"
                value={companyFormData.name}
                onChange={(e) => setCompanyFormData({ ...companyFormData, name: e.target.value })}
                required
              />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="subtitle2" sx={{ mb: 1 }}>Company Roles *</Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={companyFormData.is_supplier || false}
                        onChange={(e) => setCompanyFormData({ ...companyFormData, is_supplier: e.target.checked })}
                      />
                    }
                    label="Supplier"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={companyFormData.is_buyer || false}
                        onChange={(e) => setCompanyFormData({ ...companyFormData, is_buyer: e.target.checked })}
                      />
                    }
                    label="Buyer"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={companyFormData.is_vendor || false}
                        onChange={(e) => setCompanyFormData({ ...companyFormData, is_vendor: e.target.checked })}
                      />
                    }
                    label="Vendor"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={companyFormData.is_logistics || false}
                        onChange={(e) => setCompanyFormData({ ...companyFormData, is_logistics: e.target.checked })}
                      />
                    }
                    label="Logistics"
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={companyFormData.is_internal || false}
                        onChange={(e) => setCompanyFormData({ ...companyFormData, is_internal: e.target.checked })}
                      />
                    }
                    label="Internal"
                  />
                </Grid>
              </Grid>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Phone"
                value={companyFormData.phone}
                onChange={(e) => setCompanyFormData({ ...companyFormData, phone: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Email"
                type="email"
                value={companyFormData.email}
                onChange={(e) => setCompanyFormData({ ...companyFormData, email: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="WhatsApp"
                value={companyFormData.whatsapp}
                onChange={(e) => setCompanyFormData({ ...companyFormData, whatsapp: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Website"
                value={companyFormData.website}
                onChange={(e) => setCompanyFormData({ ...companyFormData, website: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Address"
                value={companyFormData.address}
                onChange={(e) => setCompanyFormData({ ...companyFormData, address: e.target.value })}
                multiline
                rows={2}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="City"
                value={companyFormData.city}
                onChange={(e) => setCompanyFormData({ ...companyFormData, city: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Country"
                value={companyFormData.country}
                onChange={(e) => setCompanyFormData({ ...companyFormData, country: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Default Currency</InputLabel>
                <Select
                  value={companyFormData.default_currency || 'USD'}
                  label="Default Currency"
                  onChange={(e) => setCompanyFormData({ ...companyFormData, default_currency: e.target.value as any })}
                >
                  {CURRENCIES.map(currency => (
                    <MenuItem key={currency.value} value={currency.value}>{currency.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={companyFormData.is_active}
                    onChange={(e) => setCompanyFormData({ ...companyFormData, is_active: e.target.checked })}
                  />
                }
                label="Active"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseCompanyDialog}>Cancel</Button>
          <Button
            onClick={handleSubmitCompany}
            variant="contained"
            disabled={!companyFormData.name}
          >
            {editingCompany ? 'Update' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default CompaniesPage;
