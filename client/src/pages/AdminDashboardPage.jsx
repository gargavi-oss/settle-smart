import React, { useState, useEffect } from 'react';
import { ShieldCheck, Users, Building2, MapPin, Plus, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { apiRequest } from '../lib/api.js';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingLoc, setEditingLoc] = useState(null);
  const [amenityForm, setAmenityForm] = useState({
    name: '',
    category: 'hospital',
    lat: 30.71,
    lng: 76.75,
    address: '',
  });

  const loadAdmin = async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/dashboards/admin');
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const handleSaveLocality = async (e) => {
    e.preventDefault();
    await apiRequest(`/dashboards/admin/localities/${editingLoc.id}`, {
      method: 'PATCH',
      body: {
        isVerified: editingLoc.isVerified,
        dataFreshnessNote: editingLoc.dataFreshnessNote,
        rent2BhkMin: Number(editingLoc.rent2BhkMin),
        rent2BhkMax: Number(editingLoc.rent2BhkMax),
        safetyScore: Number(editingLoc.safetyScore),
      },
    });
    setEditingLoc(null);
    await loadAdmin();
  };

  const handleAddAmenity = async (e) => {
    e.preventDefault();
    await apiRequest('/dashboards/admin/amenities', {
      method: 'POST',
      body: {
        ...amenityForm,
        lat: Number(amenityForm.lat),
        lng: Number(amenityForm.lng),
      },
    });
    setAmenityForm({ name: '', category: 'hospital', lat: 30.71, lng: 76.75, address: '' });
    await loadAdmin();
  };

  const handleResolveReport = async (propId, action) => {
    await apiRequest(`/dashboards/admin/properties/${propId}/resolve-report`, {
      method: 'PATCH',
      body: { action },
    });
    await loadAdmin();
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading Admin Panel...</div>;
  }

  const m = data?.metrics || {};
  const kpis = [
    { label: 'Registered Users', val: m.registeredUsers, icon: Users, color: 'bg-blue-50 text-[#2563EB]' },
    { label: 'Landlords', val: m.landlordsCount, icon: Building2, color: 'bg-violet-50 text-violet-600' },
    { label: 'Active Properties', val: m.activeProperties, icon: Building2, color: 'bg-emerald-50 text-emerald-600' },
    { label: 'Verified Areas', val: `${m.verifiedLocalitiesCount}/${m.localitiesCount}`, icon: MapPin, color: 'bg-amber-50 text-amber-600' },
    { label: 'Data Completeness', val: `${m.avgDataCompletenessPct}%`, icon: CheckCircle2, color: 'bg-sky-50 text-sky-600' },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      {/* Rich Navy Header */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Platform Administration
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Console</h1>
          <p className="text-sm text-slate-300 mt-0.5">
            Manage neighbourhood data, local amenities, verification status, and reported listings
          </p>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Real DB KPIs */}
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
                <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">{kpi.val}</div>
              </div>
            );
          })}
        </div>

        {/* Localities Table */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-2xs">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Neighbourhoods & Metrics</h2>
            <span className="text-xs font-medium text-slate-500">{data?.localities?.length || 0} Areas</span>
          </div>
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="p-4">Neighbourhood</th>
                <th className="p-4">City</th>
                <th className="p-4">2BHK Rent Range</th>
                <th className="p-4">Safety Score</th>
                <th className="p-4">Status</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.localities || []).map((loc) => (
                <tr key={loc.id} className="hover:bg-slate-50/60">
                  <td className="p-4 font-semibold text-slate-900">{loc.name}</td>
                  <td className="p-4 text-slate-500">{loc.city}</td>
                  <td className="p-4 tabular-nums text-slate-800">
                    ₹{loc.metrics?.rent2BhkMin?.toLocaleString('en-IN')} – ₹
                    {loc.metrics?.rent2BhkMax?.toLocaleString('en-IN')}
                  </td>
                  <td className="p-4 tabular-nums text-slate-800">{loc.metrics?.safetyScore}/100</td>
                  <td className="p-4">
                    {loc.isVerified ? (
                      <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-xs font-semibold">
                        Verified
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-700 text-xs font-semibold">
                        Pending Review
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingLoc({
                          id: loc.id,
                          name: loc.name,
                          isVerified: loc.isVerified,
                          dataFreshnessNote: loc.dataFreshnessNote,
                          rent2BhkMin: loc.metrics?.rent2BhkMin || 20000,
                          rent2BhkMax: loc.metrics?.rent2BhkMax || 30000,
                          safetyScore: loc.metrics?.safetyScore || 80,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#2563EB] hover:border-[#2563EB] cursor-pointer"
                    >
                      Edit / Verify
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Add Amenity */}
          <form onSubmit={handleAddAmenity} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3.5 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#2563EB]" /> Add Local Amenity
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Amenity name"
                value={amenityForm.name}
                onChange={(e) => setAmenityForm({ ...amenityForm, name: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
              <select
                value={amenityForm.category}
                onChange={(e) => setAmenityForm({ ...amenityForm, category: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option value="hospital">Hospital</option>
                <option value="school">School</option>
                <option value="grocery">Grocery</option>
                <option value="transit">Transit</option>
                <option value="park">Park</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="Address"
              value={amenityForm.address}
              onChange={(e) => setAmenityForm({ ...amenityForm, address: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                step="0.0001"
                value={amenityForm.lat}
                onChange={(e) => setAmenityForm({ ...amenityForm, lat: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
              <input
                type="number"
                step="0.0001"
                value={amenityForm.lng}
                onChange={(e) => setAmenityForm({ ...amenityForm, lng: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
            >
              Add & Link to Nearby Areas
            </button>
          </form>

          {/* Reported Listings */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3.5 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Reported Listings ({data?.reportedListings?.length || 0})
            </h2>
            {(data?.reportedListings || []).length === 0 ? (
              <p className="text-sm text-slate-500">No reported listings pending review.</p>
            ) : (
              data.reportedListings.map((p) => (
                <div key={p.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                  <p className="text-xs text-red-600">Reason: {p.reportReason}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleResolveReport(p.id, 'keep')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium cursor-pointer"
                    >
                      Dismiss Report
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveReport(p.id, 'deactivate')}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                    >
                      Deactivate Listing
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {editingLoc && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLocality}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Edit {editingLoc.name}</h3>
              <button type="button" onClick={() => setEditingLoc(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={editingLoc.isVerified}
                onChange={(e) => setEditingLoc({ ...editingLoc, isVerified: e.target.checked })}
              />
              Mark Neighbourhood Data as Verified
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">2BHK Min Rent</label>
                <input
                  type="number"
                  value={editingLoc.rent2BhkMin}
                  onChange={(e) => setEditingLoc({ ...editingLoc, rent2BhkMin: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">2BHK Max Rent</label>
                <input
                  type="number"
                  value={editingLoc.rent2BhkMax}
                  onChange={(e) => setEditingLoc({ ...editingLoc, rent2BhkMax: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Safety Score (0–100)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={editingLoc.safetyScore}
                onChange={(e) => setEditingLoc({ ...editingLoc, safetyScore: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Freshness Note</label>
              <input
                type="text"
                value={editingLoc.dataFreshnessNote}
                onChange={(e) => setEditingLoc({ ...editingLoc, dataFreshnessNote: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
            >
              Save Updates
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
