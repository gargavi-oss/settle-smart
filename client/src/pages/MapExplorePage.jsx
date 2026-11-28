import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Star, ShieldCheck, Building2, MessageSquarePlus, MapPin } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import InteractiveMap from '../components/InteractiveMap.jsx';

export default function MapExplorePage() {
  const { user } = useAuth();
  const [localities, setLocalities] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [visibleAmenities, setVisibleAmenities] = useState(['hospital', 'school', 'grocery', 'transit', 'park']);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '', residentType: 'family' });
  const [reviewMsg, setReviewMsg] = useState('');

  const loadLocalities = async () => {
    const params = new URLSearchParams();
    if (searchQ) params.set('q', searchQ);
    if (cityFilter !== 'all') params.set('city', cityFilter);
    const data = await apiRequest(`/localities?${params.toString()}`);
    setLocalities(data.localities || []);
    if (!selectedId && data.localities?.length > 0) {
      setSelectedId(data.localities[0].id);
    }
  };

  useEffect(() => {
    loadLocalities();
  }, [searchQ, cityFilter]);

  useEffect(() => {
    if (!selectedId) return;
    apiRequest(`/localities/${selectedId}`)
      .then((d) => setDetail(d))
      .catch(console.error);
  }, [selectedId]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedId) return;
    try {
      await apiRequest(`/localities/${selectedId}/reviews`, {
        method: 'POST',
        body: reviewForm,
      });
      setReviewForm({ rating: 5, title: '', comment: '', residentType: 'family' });
      setReviewMsg('Review posted!');
      const updated = await apiRequest(`/localities/${selectedId}`);
      setDetail(updated);
      setTimeout(() => setReviewMsg(''), 3000);
    } catch (err) {
      setReviewMsg(err.message);
    }
  };

  const cities = Array.from(new Set(localities.map((l) => l.city))).filter(Boolean);

  const mapItems = localities.map((loc) => ({
    locality: loc,
    nearbyAmenities: detail?.locality?.id === loc.id ? detail.amenities : [],
  }));

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      {/* Rich Navy Header */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
              <MapPin className="w-3.5 h-3.5" /> Interactive Neighbourhood Explorer
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Explore Neighbourhoods, Amenities & Reviews
            </h1>
          </div>
          <span className="text-xs font-semibold bg-white/10 border border-white/15 px-3 py-1.5 rounded-full">
            {localities.length} Areas Indexed
          </span>
        </div>
      </div>

      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-2xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search area or city..."
                className="pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm w-full sm:w-64 focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white text-slate-800"
            >
              <option value="all">All Available Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['hospital', 'school', 'grocery', 'transit', 'park'].map((cat) => {
              const active = visibleAmenities.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setVisibleAmenities((prev) =>
                      prev.includes(cat) ? prev.filter((x) => x !== cat) : [...prev, cat]
                    )
                  }
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <InteractiveMap
              recommendations={mapItems}
              selectedLocalityId={selectedId}
              onSelectLocality={(id) => setSelectedId(id)}
              visibleAmenityTypes={visibleAmenities}
              heightClass="h-[360px] sm:h-[480px] lg:h-[620px]"
            />
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 lg:max-h-[620px] lg:overflow-y-auto shadow-2xs">
            {!detail ? (
              <div className="text-sm text-slate-500">Tap any area on the map to see details.</div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">
                      {detail.locality.name}, {detail.locality.city}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">{detail.locality.dataFreshnessNote}</p>
                  </div>
                  {detail.locality.isVerified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 text-xs font-semibold shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5" /> Verified
                    </span>
                  )}
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{detail.locality.description}</p>

                {detail.metrics && (
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100">
                      <span className="text-slate-500 block">2BHK Rent Range</span>
                      <span className="font-bold text-slate-900 tabular-nums mt-0.5 block">
                        ₹{detail.metrics.rent2BhkMin.toLocaleString('en-IN')} – ₹
                        {detail.metrics.rent2BhkMax.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                      <span className="text-slate-500 block">Safety Score</span>
                      <span className="font-bold text-emerald-700 tabular-nums mt-0.5 block">
                        {detail.metrics.safetyScore}/100
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-100">
                      <span className="text-slate-500 block">Walkability / Parks</span>
                      <span className="font-bold text-slate-900 tabular-nums mt-0.5 block">
                        {detail.metrics.walkabilityScore} / {detail.metrics.greenCoverScore}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500 block">Available Rentals</span>
                      <Link
                        to={`/properties?localityId=${detail.locality.id}`}
                        className="font-bold text-[#2563EB] hover:underline flex items-center gap-1 mt-0.5"
                      >
                        <Building2 className="w-3.5 h-3.5" /> {detail.availablePropertiesCount} Homes
                      </Link>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Nearby Places ({detail.amenities?.length || 0})
                  </h3>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {(detail.amenities || []).map((am) => (
                      <div
                        key={am.id}
                        className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100"
                      >
                        <div className="min-w-0 pr-2">
                          <span className="font-medium text-slate-900">{am.name}</span>
                          <span className="ml-2 uppercase text-[10px] font-semibold text-[#2563EB]">
                            {am.category}
                          </span>
                        </div>
                        <span className="text-slate-500 tabular-nums shrink-0">{am.distanceKm} km</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Resident Reviews ({detail.reviews?.length || 0})
                  </h3>
                  {(detail.reviews || []).map((r) => (
                    <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-900">{r.title}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                          <Star className="w-3.5 h-3.5 fill-current" /> {r.rating}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{r.comment}</p>
                      <span className="text-[10px] text-slate-400 block">
                        {r.authorName} · {r.residentType}
                      </span>
                    </div>
                  ))}

                  {user && (
                    <form onSubmit={handleReviewSubmit} className="space-y-2 pt-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                        <MessageSquarePlus className="w-3.5 h-3.5 text-[#2563EB]" /> Write a Review
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Review title"
                        value={reviewForm.title}
                        onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                      />
                      <textarea
                        required
                        rows={2}
                        placeholder="Share what it's like living here..."
                        value={reviewForm.comment}
                        onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={reviewForm.rating}
                          onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n} Stars
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                        >
                          Post Review
                        </button>
                      </div>
                      {reviewMsg && <p className="text-xs text-[#2563EB]">{reviewMsg}</p>}
                    </form>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
