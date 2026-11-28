import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit3, Check, X, Building2, Eye, MessageSquare, Users } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function LandlordDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [localities, setLocalities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [replyMap, setReplyMap] = useState({});
  const [form, setForm] = useState({
    localityId: 'loc-sec70-mohali',
    title: '',
    description: '',
    bhk: 2,
    monthlyRent: 24000,
    areaSqFt: 1100,
    furnishing: 'Semi-Furnished',
    amenities: 'Covered Parking, Power Backup',
    status: 'available',
  });
  const [photoFile, setPhotoFile] = useState(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [dash, locs] = await Promise.all([
        apiRequest('/dashboards/landlord'),
        apiRequest('/localities'),
      ]);
      setData(dash);
      setLocalities(locs.localities || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setData(null);
    if (user?.id) {
      loadDashboard();
    }
  }, [user?.id]);

  const handleSaveProperty = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiRequest(`/properties/${editingId}`, {
          method: 'PATCH',
          body: {
            ...form,
            bhk: Number(form.bhk),
            monthlyRent: Number(form.monthlyRent),
            areaSqFt: Number(form.areaSqFt),
            amenities: form.amenities.split(',').map((s) => s.trim()).filter(Boolean),
          },
        });
      } else {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
        if (photoFile) fd.append('photos', photoFile);
        await apiRequest('/properties', { method: 'POST', body: fd });
      }
      setShowModal(false);
      setEditingId(null);
      setPhotoFile(null);
      await loadDashboard();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this property listing?')) return;
    await apiRequest(`/properties/${id}`, { method: 'DELETE' });
    await loadDashboard();
  };

  const handleEnquiryStatus = async (enqId, status) => {
    await apiRequest(`/enquiries/${enqId}`, {
      method: 'PATCH',
      body: { status, landlordReply: replyMap[enqId] || '' },
    });
    await loadDashboard();
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading Landlord Hub...</div>;
  }

  const m = data?.metrics || {};

  const kpis = [
    { label: 'Total Listings', val: m.totalListings, icon: Building2, color: 'bg-blue-50 text-[#2563EB]' },
    { label: 'Active Listings', val: m.activeListings, icon: Check, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Property Views', val: m.totalViews, icon: Eye, color: 'bg-violet-50 text-violet-600' },
    { label: 'Pending Enquiries', val: m.pendingEnquiries, icon: MessageSquare, color: 'bg-amber-50 text-amber-600' },
    { label: 'Interested Tenants', val: m.interestedTenants, icon: Users, color: 'bg-sky-50 text-sky-600' },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      {/* Rich Navy Header */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
              <Building2 className="w-3.5 h-3.5" /> Landlord Portal
            </div>
            <h1 className="text-2xl font-bold tracking-tight">My Properties & Enquiries</h1>
            <p className="text-sm text-slate-300 mt-0.5">
              {data?.landlord?.fullName} · {data?.landlord?.agencyName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm({
                localityId: localities[0]?.id || 'loc-sec70-mohali',
                title: '',
                description: '',
                bhk: 2,
                monthlyRent: 24000,
                areaSqFt: 1100,
                furnishing: 'Semi-Furnished',
                amenities: 'Covered Parking, Power Backup',
                status: 'available',
              });
              setShowModal(true);
            }}
            className="px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" /> Add Property
          </button>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${kpi.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">{kpi.val ?? 0}</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Listings */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900">Your Listings</h2>
            <div className="divide-y divide-slate-100">
              {(data?.listings || []).map((prop) => (
                <div key={prop.id} className="py-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={
                        prop.images?.[0]?.url ||
                        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=300&q=60'
                      }
                      alt={prop.title}
                      className="w-16 h-14 rounded-lg object-cover shrink-0 bg-slate-100"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">{prop.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {prop.locality?.name} · {prop.bhk} BHK · ₹{prop.monthlyRent.toLocaleString('en-IN')}/mo ·{' '}
                        <span className="capitalize font-semibold text-emerald-600">{prop.status}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(prop.id);
                        setForm({
                          localityId: prop.localityId,
                          title: prop.title,
                          description: prop.description,
                          bhk: prop.bhk,
                          monthlyRent: prop.monthlyRent,
                          areaSqFt: prop.areaSqFt,
                          furnishing: prop.furnishing,
                          amenities: (prop.amenities || []).join(', '),
                          status: prop.status,
                        });
                        setShowModal(true);
                      }}
                      className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] cursor-pointer"
                      aria-label="Edit listing"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(prop.id)}
                      className="p-2 rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                      aria-label="Delete listing"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Enquiries */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900">Tenant Enquiries</h2>
            <div className="space-y-3 max-h-[540px] overflow-y-auto">
              {(data?.enquiries || []).length === 0 ? (
                <p className="text-sm text-slate-500">No enquiries received yet.</p>
              ) : (
                data.enquiries.map((enq) => (
                  <div key={enq.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">{enq.tenantName}</span>
                        <span className="text-[11px] text-slate-500">{enq.propertyTitle}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          enq.status === 'accepted'
                            ? 'bg-emerald-50 text-emerald-700'
                            : enq.status === 'declined'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {enq.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">"{enq.message}"</p>
                    <input
                      type="text"
                      placeholder="Write a reply to tenant..."
                      value={replyMap[enq.id] ?? enq.landlordReply ?? ''}
                      onChange={(e) => setReplyMap({ ...replyMap, [enq.id]: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#2563EB]"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEnquiryStatus(enq.id, 'accepted')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEnquiryStatus(enq.id, 'contacted')}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
                      >
                        Contacted
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEnquiryStatus(enq.id, 'declined')}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-red-600 text-xs font-semibold cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProperty}
            className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 space-y-3.5 max-h-[90vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? 'Edit Property' : 'Add New Property'}
              </h2>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Neighbourhood</label>
              <select
                value={form.localityId}
                onChange={(e) => setForm({ ...form, localityId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              >
                {localities.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}, {l.city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <textarea
                required
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">BHK</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={form.bhk}
                  onChange={(e) => setForm({ ...form, bhk: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Monthly Rent (₹)</label>
                <input
                  type="number"
                  min={2000}
                  value={form.monthlyRent}
                  onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Area (sq.ft)</label>
                <input
                  type="number"
                  min={200}
                  value={form.areaSqFt}
                  onChange={(e) => setForm({ ...form, areaSqFt: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Furnishing</label>
                <select
                  value={form.furnishing}
                  onChange={(e) => setForm({ ...form, furnishing: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                >
                  <option value="Unfurnished">Unfurnished</option>
                  <option value="Semi-Furnished">Semi-Furnished</option>
                  <option value="Fully Furnished">Fully Furnished</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                >
                  <option value="available">Available</option>
                  <option value="rented">Rented</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            {!editingId && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Property Photo (Optional Upload)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  className="w-full text-xs"
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Publish Listing'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
