"use client";

import {useEffect, useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";

interface Company {
  id: string;
  name: string;
  company_type: string;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  default_currency: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface CompanyDetailProps {
  companyId: string;
}

export default function CompanyDetail({companyId}: CompanyDetailProps) {
  const router = useRouter();
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCompany();
  }, [companyId]);

  const fetchCompany = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/companies/${companyId}`);
      const result = await response.json();

      if (result.ok) {
        setCompany(result.data);
      } else {
        setError(result.error || "Failed to load company");
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-8">Loading company details...</div>;
  }

  if (error || !company) {
    return (
      <div className="text-red-600 py-4">
        Error: {error || "Company not found"}
        <div className="mt-4">
          <Link href="/companies" className="text-indigo-600 hover:underline">
            ← Back to Companies
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">{company.name}</h1>
          <p className="text-gray-600 mt-1">
            {company.company_type} • {company.country || "No country specified"}
          </p>
        </div>
        <div className="flex space-x-2">
          <Link
            href={`/companies/${companyId}/edit`}
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            Edit
          </Link>
          <Link
            href="/companies"
            className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300"
          >
            Back
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="grid grid-cols-2 gap-6">
          <div>
            <h2 className="text-lg font-semibold mb-4">Contact Information</h2>
            <dl className="space-y-2">
              <div>
                <dt className="text-sm font-medium text-gray-500">Phone</dt>
                <dd className="text-gray-900">{company.phone || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Email</dt>
                <dd className="text-gray-900">{company.email || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">WhatsApp</dt>
                <dd className="text-gray-900">{company.whatsapp || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Website</dt>
                <dd className="text-gray-900">
                  {company.website ? (
                    <a href={company.website} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                      {company.website}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-4">Location</h2>
            <dl className="space-y-2">
              <div>
                <dt className="text-sm font-medium text-gray-500">Address</dt>
                <dd className="text-gray-900">{company.address || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">City</dt>
                <dd className="text-gray-900">{company.city || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Country</dt>
                <dd className="text-gray-900">{company.country || "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-gray-500">Default Currency</dt>
                <dd className="text-gray-900">{company.default_currency || "—"}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t">
          <div className="flex items-center space-x-4">
            <span
              className={`px-3 py-1 rounded-full text-sm font-medium ${
                company.is_active
                  ? "bg-green-100 text-green-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              {company.is_active ? "Active" : "Inactive"}
            </span>
            <span className="text-sm text-gray-500">
              Created: {new Date(company.created_at).toLocaleDateString()}
            </span>
            <span className="text-sm text-gray-500">
              Updated: {new Date(company.updated_at).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <CompanyContacts companyId={companyId} />
      </div>
    </div>
  );
}

//Company Contacts Component
function CompanyContacts({companyId}: {companyId: string}) {
  const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    fetchContacts();
  }, [companyId]);

  const fetchContacts = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/companies/${companyId}/contacts`);
      const result = await response.json();

      if (result.ok) {
        setContacts(result.data);
      }
    } catch (err) {
      console.error("Failed to load contacts", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddContact = async (contactData: any) => {
    try {
      const response = await fetch(`/api/companies/${companyId}/contacts`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(contactData),
      });

      const result = await response.json();
      if (result.ok) {
        setShowAddForm(false);
        fetchContacts();
      }
    } catch (err) {
      console.error("Failed to add contact", err);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Contacts</h2>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 text-sm"
        >
          {showAddForm ? "Cancel" : "Add Contact"}
        </button>
      </div>

      {showAddForm && (
        <ContactForm
          onSubmit={handleAddContact}
          onCancel={() => setShowAddForm(false)}
        />
      )}

      {loading ? (
        <div className="text-center py-4">Loading contacts...</div>
      ) : contacts.length === 0 ? (
        <div className="text-center py-4 text-gray-500">No contacts yet</div>
      ) : (
        <div className="space-y-4">
          {contacts.map((contact) => (
            <div key={contact.id} className="border-b pb-4 last:border-b-0">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-medium">{contact.full_name}</h3>
                    {contact.is_primary && (
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                        Primary
                      </span>
                    )}
                    {contact.role_title && (
                      <span className="text-sm text-gray-500">({contact.role_title})</span>
                    )}
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-gray-600">
                    {contact.phone && <div>Phone: {contact.phone}</div>}
                    {contact.email && <div>Email: {contact.email}</div>}
                    {contact.whatsapp && <div>WhatsApp: {contact.whatsapp}</div>}
                  </div>
                </div>
                <span
                  className={`px-2 py-1 rounded text-xs ${
                    contact.is_active
                      ? "bg-green-100 text-green-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {contact.is_active ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

//Contact Form Component
function ContactForm({
  onSubmit,
  onCancel,
  initialData,
}: {
  onSubmit: (data: any) => void;
  onCancel: () => void;
  initialData?: any;
}) {
  const [formData, setFormData] = useState({
    full_name: initialData?.full_name || "",
    role_title: initialData?.role_title || "",
    phone: initialData?.phone || "",
    whatsapp: initialData?.whatsapp || "",
    email: initialData?.email || "",
    is_primary: initialData?.is_primary || false,
    is_active: initialData?.is_active ?? true,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="mb-4 p-4 bg-gray-50 rounded-lg space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Full Name *
          </label>
          <input
            type="text"
            required
            value={formData.full_name}
            onChange={(e) => setFormData({...formData, full_name: e.target.value})}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Role Title
          </label>
          <input
            type="text"
            value={formData.role_title}
            onChange={(e) => setFormData({...formData, role_title: e.target.value})}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
          />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
          <input
            type="text"
            value={formData.phone}
            onChange={(e) => setFormData({...formData, phone: e.target.value})}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({...formData, email: e.target.value})}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">WhatsApp</label>
          <input
            type="text"
            value={formData.whatsapp}
            onChange={(e) => setFormData({...formData, whatsapp: e.target.value})}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
          />
        </div>
      </div>
      <div className="flex items-center space-x-4">
        <label className="flex items-center">
          <input
            type="checkbox"
            checked={formData.is_primary}
            onChange={(e) => setFormData({...formData, is_primary: e.target.checked})}
            className="mr-2"
          />
          <span className="text-sm text-gray-700">Primary Contact</span>
        </label>
        <label className="flex items-center">
          <input
            type="checkbox"
            checked={formData.is_active}
            onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
            className="mr-2"
          />
          <span className="text-sm text-gray-700">Active</span>
        </label>
      </div>
      <div className="flex space-x-2">
        <button
          type="submit"
          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 text-sm"
        >
          Save Contact
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="bg-gray-200 text-gray-800 px-4 py-2 rounded-md hover:bg-gray-300 text-sm"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

