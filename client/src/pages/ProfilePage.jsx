import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { User, Bookmark, Building2, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savedLocalities, setSavedLocalities] = useState([]);
  const [savedProperties, setSavedProperties] = useState([]);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    Promise.all([
      apiRequest('/localities/saved/list'),
      apiRequest('/properties/saved/list'),
    ]).then(([locs, props]) => {
      setSavedLocalities(locs.savedLocalities || []);
      setSavedProperties(props.savedProperties || []);
    });
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    await apiRequest('/users/me', { method: 'PATCH', body: { name, phone } });
    await refreshUser();
    setSavedMsg('Profile updated!');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-7">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
            <User className="w-3.5 h-3.5" /> Account Settings
          </div>
          <h1 className="text-2xl font-bold tracking-tight">My Profile & Saved Items</h1>
        </div>
      </div>

      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">Personal Details</h2>

          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
            >
              Save Changes
            </button>
          </form>
          {savedMsg && (
            <p className="text-xs text-emerald-600 flex items-center gap-1 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#2563EB]" /> Saved Neighbourhoods ({savedLocalities.length})
            </h2>
            {savedLocalities.length === 0 ? (
              <p className="text-xs text-slate-500">No saved areas yet.</p>
            ) : (
              <div className="space-y-2.5">
                {savedLocalities.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex justify-between items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {s.locality.name}, {s.locality.city}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        2BHK: ₹{s.metrics?.rent2BhkMin?.toLocaleString('en-IN')}–₹
                        {s.metrics?.rent2BhkMax?.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <Link
                      to={`/properties?localityId=${s.localityId}`}
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      View Flats →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#2563EB]" /> Saved Rentals ({savedProperties.length})
            </h2>
            {savedProperties.length === 0 ? (
              <p className="text-xs text-slate-500">No saved properties yet.</p>
            ) : (
              <div className="space-y-2.5">
                {savedProperties.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex justify-between items-center"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{p.title}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {p.locality?.name} · ₹{p.monthlyRent.toLocaleString('en-IN')}/mo
                      </p>
                    </div>
                    <Link to="/properties" className="text-xs font-semibold text-[#2563EB] hover:underline">
                      View →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
