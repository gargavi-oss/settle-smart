import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Search,
  Bookmark,
  MapPin,
  Send,
  Flag,
  CheckCircle2,
  X,
  Building2,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function PropertiesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [properties, setProperties] = useState([]);
  const [localities, setLocalities] = useState([]);
  const [myEnquiries, setMyEnquiries] = useState([]);
  const [filters, setFilters] = useState({
    q: '',
    localityId: searchParams.get('localityId') || 'all',
    bhk: 'all',
    maxRent: '',
    sort: 'newest',
  });
  const [selectedProp, setSelectedProp] = useState(null);
  const [enquiryForm, setEnquiryForm] = useState({ message: '', moveInDate: '2026-12-01' });
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const loadProperties = async () => {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.localityId !== 'all') params.set('localityId', filters.localityId);
    if (filters.bhk !== 'all') params.set('bhk', filters.bhk);
    if (filters.maxRent) params.set('maxRent', filters.maxRent);
    if (filters.sort) params.set('sort', filters.sort);

    const data = await apiRequest(`/properties?${params.toString()}`);
    setProperties(data.properties || []);
  };

  useEffect(() => {
    apiRequest('/localities').then((d) => setLocalities(d.localities || []));
  }, []);

  useEffect(() => {
    loadProperties();
  }, [filters, user?.id]);

  useEffect(() => {
    if (user) {
      apiRequest('/enquiries')
        .then((d) => setMyEnquiries(d.enquiries || []))
        .catch(() => setMyEnquiries([]));
    } else {
      setMyEnquiries([]);
    }
  }, [user?.id]);

  const handleToggleSave = async (prop) => {
    if (!user) return navigate('/login');
    if (prop.isSaved) {
      await apiRequest(`/properties/${prop.id}/save`, { method: 'DELETE' });
    } else {
      await apiRequest(`/properties/${prop.id}/save`, { method: 'POST' });
    }
    await loadProperties();
  };

  const handleOpenProperty = async (propId) => {
    const data = await apiRequest(`/properties/${propId}`);
    setSelectedProp(data.property);
    setFeedbackMsg('');
  };

  const handleSendEnquiry = async (e) => {
    e.preventDefault();
    if (!user) return navigate('/login');
    try {
      await apiRequest('/enquiries', {
        method: 'POST',
        body: {
          propertyId: selectedProp.id,
          message: enquiryForm.message,
          moveInDate: enquiryForm.moveInDate,
        },
      });
      setEnquiryForm({ message: '', moveInDate: '2026-12-01' });
      setFeedbackMsg('Your message has been sent to the landlord!');
      const enqData = await apiRequest('/enquiries');
      setMyEnquiries(enqData.enquiries || []);
    } catch (err) {
      setFeedbackMsg(err.message);
    }
  };

  const handleReport = async (propId) => {
    if (!user) return navigate('/login');
    await apiRequest(`/properties/${propId}/report`, {
      method: 'POST',
      body: { reason: 'Reported for admin verification review' },
    });
    setFeedbackMsg('Listing flagged for review.');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      {/* Rich Navy Header */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-7 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
              <Building2 className="w-3.5 h-3.5" /> Rental Marketplace
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Flats & Houses for Rent</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Browse available homes across all active neighbourhoods
            </p>
          </div>
          <span className="text-xs font-semibold bg-[#2563EB] text-white px-3.5 py-1.5 rounded-full tabular-nums">
            {properties.length} Available Homes
          </span>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
        {/* Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 shadow-2xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
              placeholder="Search area or title..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <select
            value={filters.localityId}
            onChange={(e) => setFilters({ ...filters, localityId: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white text-slate-800"
          >
            <option value="all">All Neighbourhoods</option>
            {localities.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}, {l.city}
              </option>
            ))}
          </select>

          <select
            value={filters.bhk}
            onChange={(e) => setFilters({ ...filters, bhk: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white text-slate-800"
          >
            <option value="all">Any Size</option>
            <option value="1">1 BHK</option>
            <option value="2">2 BHK</option>
            <option value="3">3 BHK</option>
          </select>

          <input
            type="number"
            placeholder="Max Rent (₹)"
            value={filters.maxRent}
            onChange={(e) => setFilters({ ...filters, maxRent: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
          />

          <select
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white text-slate-800"
          >
            <option value="newest">Newest First</option>
            <option value="rent_asc">Rent: Low to High</option>
            <option value="rent_desc">Rent: High to Low</option>
          </select>
        </div>

        {/* Property Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {properties.map((prop) => (
            <div
              key={prop.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#2563EB] hover:shadow-md transition-all"
            >
              <div>
                <div className="relative h-48 sm:h-52 bg-slate-100">
                  <img
                    src={
                      prop.images?.[0]?.url ||
                      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80'
                    }
                    alt={prop.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-white/95 text-slate-900 text-[11px] font-semibold shadow-xs">
                    {prop.bhk} BHK · {prop.furnishing}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleSave(prop)}
                    aria-label="Save property"
                    className={`absolute top-3 right-3 p-2 rounded-full shadow-xs transition-colors cursor-pointer ${
                      prop.isSaved
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-white/95 text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-semibold text-[#2563EB] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {prop.locality?.name}, {prop.locality?.city}
                    </span>
                    <span className="tabular-nums">{prop.areaSqFt} sq.ft</span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 line-clamp-1">{prop.title}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {prop.description}
                  </p>
                </div>
              </div>

              <div className="px-4 sm:px-5 py-3.5 border-t border-slate-100 flex items-center justify-between bg-slate-50/70">
                <div>
                  <span className="text-base font-bold text-slate-900 tabular-nums">
                    ₹{prop.monthlyRent.toLocaleString('en-IN')}
                  </span>
                  <span className="text-xs text-slate-500"> / month</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenProperty(prop.id)}
                  className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* My Submitted Enquiries Tracker */}
        {user && myEnquiries.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3 shadow-2xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#2563EB]" />
              Your Sent Enquiries
            </h2>
            <div className="divide-y divide-slate-100">
              {myEnquiries.map((enq) => (
                <div key={enq.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{enq.property?.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">"{enq.message}"</p>
                    {enq.landlordReply && (
                      <p className="text-xs text-[#2563EB] mt-1 font-medium">
                        Landlord Reply: {enq.landlordReply}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase ${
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
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Property Detail & Enquiry Modal */}
      {selectedProp && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900">{selectedProp.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedProp.locality?.name}, {selectedProp.locality?.city} · Owner:{' '}
                  {selectedProp.landlord?.fullName} ({selectedProp.landlord?.agencyName})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProp(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <img
              src={selectedProp.images?.[0]?.url}
              alt={selectedProp.title}
              className="w-full h-48 sm:h-60 object-cover rounded-xl"
            />

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-xs">
              <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100">
                <span className="text-slate-500 block">Monthly Rent</span>
                <span className="font-bold text-slate-900 text-xs sm:text-sm tabular-nums">
                  ₹{selectedProp.monthlyRent.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
                <span className="text-slate-500 block">Deposit</span>
                <span className="font-bold text-slate-900 text-xs sm:text-sm tabular-nums">
                  ₹{(selectedProp.securityDeposit || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Views</span>
                <span className="font-bold text-slate-900 text-xs sm:text-sm tabular-nums">
                  {selectedProp.viewsCount}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{selectedProp.description}</p>

            <div className="flex flex-wrap gap-1.5">
              {(selectedProp.amenities || []).map((am) => (
                <span
                  key={am}
                  className="px-2.5 py-1 rounded-md bg-blue-50 text-[#2563EB] text-xs font-medium"
                >
                  {am}
                </span>
              ))}
            </div>

            {feedbackMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> {feedbackMsg}
              </div>
            )}

            <form onSubmit={handleSendEnquiry} className="border-t border-slate-100 pt-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Message the Landlord</h3>
              <textarea
                required
                rows={3}
                value={enquiryForm.message}
                onChange={(e) => setEnquiryForm({ ...enquiryForm, message: e.target.value })}
                placeholder="Hi, I'm interested in this flat. When can I visit?"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Move-in Date:</span>
                  <input
                    type="date"
                    value={enquiryForm.moveInDate}
                    onChange={(e) => setEnquiryForm({ ...enquiryForm, moveInDate: e.target.value })}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleReport(selectedProp.id)}
                    className="px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-500 hover:text-red-600 flex items-center gap-1 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Send Enquiry
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
