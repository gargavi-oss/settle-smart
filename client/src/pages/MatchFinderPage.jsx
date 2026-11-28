import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  GitCompare,
  Building2,
  Clock,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  CheckCircle2,
  X,
  Info,
  Compass,
  List,
  Map as MapIcon,
} from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import InteractiveMap from '../components/InteractiveMap.jsx';

const WORKPLACE_PRESETS = [
  { name: 'IT Park, Chandigarh', lat: 30.7285, lng: 76.8432 },
  { name: 'Sector 17 Commercial Hub', lat: 30.7405, lng: 76.7821 },
  { name: 'PGIMER / Sector 12', lat: 30.7649, lng: 76.7750 },
  { name: 'QuarkCity / Industrial Area Mohali', lat: 30.7088, lng: 76.6975 },
  { name: 'Elante / Industrial Area Phase 1', lat: 30.7056, lng: 76.8013 },
];

const WEIGHT_PRESETS = [
  {
    id: 'balanced',
    label: 'Balanced',
    weights: { affordability: 25, commute: 25, healthcare: 15, education: 10, connectivity: 10, lifestyle: 10, safety: 5 },
  },
  {
    id: 'budget',
    label: 'Save Money',
    weights: { affordability: 45, commute: 20, healthcare: 10, education: 5, connectivity: 10, lifestyle: 5, safety: 5 },
  },
  {
    id: 'commute',
    label: 'Short Commute',
    weights: { affordability: 20, commute: 45, healthcare: 10, education: 5, connectivity: 10, lifestyle: 5, safety: 5 },
  },
  {
    id: 'family',
    label: 'Family & Schools',
    weights: { affordability: 20, commute: 15, healthcare: 20, education: 20, connectivity: 5, lifestyle: 10, safety: 10 },
  },
];

const DEFAULT_PREFS = {
  monthlyBudgetMin: 18000,
  monthlyBudgetMax: 32000,
  workplaceName: 'IT Park, Chandigarh',
  workplaceLat: 30.7285,
  workplaceLng: 76.8432,
  maxCommuteMinutes: 30,
  transportMode: 'two_wheeler',
  householdStatus: 'family',
  preferredPropertyType: '2BHK',
  healthcarePriority: 4,
  schoolPriority: 4,
  groceryPriority: 4,
  transitPriority: 3,
  safetyPriority: 5,
  connectivityPriority: 4,
  lifestylePreferences: ['family_friendly', 'parks_recreation'],
  weights: WEIGHT_PRESETS[0].weights,
};

function priorityTag(val) {
  if (val >= 30) return 'Very High';
  if (val >= 15) return 'High';
  if (val >= 10) return 'Normal';
  if (val > 0) return 'Low';
  return 'Off';
}

export default function MatchFinderPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [recommendations, setRecommendations] = useState([]);
  const [selectedLocalityId, setSelectedLocalityId] = useState(null);
  const [expandedBreakdown, setExpandedBreakdown] = useState({});
  const [savedIds, setSavedIds] = useState(new Set());
  const [compareIds, setCompareIds] = useState([]);
  const [sortBy, setSortBy] = useState('match');
  const [visibleAmenities, setVisibleAmenities] = useState(['hospital', 'school', 'grocery']);
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [mobileView, setMobileView] = useState('list');
  const [loading, setLoading] = useState(true);
  const [savingMsg, setSavingMsg] = useState('');

  const runMatching = useCallback(
    async (customPrefs = null, saveToDb = false) => {
      setLoading(true);
      try {
        const payload = customPrefs || prefs;
        if (saveToDb && user) {
          await apiRequest('/preferences', { method: 'POST', body: payload });
        }
        const data = await apiRequest('/matching/recommendations', {
          method: 'POST',
          body: payload,
        });
        setRecommendations(data.recommendations || []);
        if (data.recommendations?.length > 0) {
          setSelectedLocalityId((prev) => prev || data.recommendations[0].localityId);
        }
        if (saveToDb) {
          setSavingMsg(user ? 'Your preferences are saved!' : 'Updated your neighbourhood rankings');
          setTimeout(() => setSavingMsg(''), 3000);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [prefs, user]
  );

  useEffect(() => {
    let active = true;
    async function init() {
      let initialPrefs = { ...DEFAULT_PREFS };
      setSavedIds(new Set());
      setCompareIds([]);

      if (user) {
        try {
          const [prefData, savedData] = await Promise.all([
            apiRequest('/preferences'),
            apiRequest('/localities/saved/list'),
          ]);
          if (prefData.preferences && active) {
            initialPrefs = { ...initialPrefs, ...prefData.preferences };
          }
          if (savedData.savedLocalities && active) {
            setSavedIds(new Set(savedData.savedLocalities.map((s) => s.localityId)));
          }
        } catch {
          // ignore
        }
      }

      const qWorkplace = searchParams.get('workplace');
      const qBudget = searchParams.get('budget');
      const qBhk = searchParams.get('bhk');
      if (qWorkplace) {
        const preset = WORKPLACE_PRESETS.find((w) => w.name === qWorkplace);
        if (preset) {
          initialPrefs.workplaceName = preset.name;
          initialPrefs.workplaceLat = preset.lat;
          initialPrefs.workplaceLng = preset.lng;
        }
      }
      if (qBudget && Number(qBudget) > 0) {
        initialPrefs.monthlyBudgetMax = Number(qBudget);
      }
      if (qBhk) {
        initialPrefs.preferredPropertyType = qBhk;
      }

      if (active) {
        setPrefs(initialPrefs);
        await runMatching(initialPrefs, false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [user, searchParams]);

  const handleToggleSave = async (localityId) => {
    if (!user) {
      navigate('/login');
      return;
    }
    const isSaved = savedIds.has(localityId);
    try {
      if (isSaved) {
        await apiRequest(`/localities/${localityId}/save`, { method: 'DELETE' });
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(localityId);
          return next;
        });
      } else {
        await apiRequest(`/localities/${localityId}/save`, { method: 'POST', body: {} });
        setSavedIds((prev) => new Set(prev).add(localityId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleCompare = (localityId) => {
    setCompareIds((prev) =>
      prev.includes(localityId) ? prev.filter((id) => id !== localityId) : [...prev.slice(-2), localityId]
    );
  };

  const sortedRecommendations = [...recommendations].sort((a, b) => {
    if (sortBy === 'affordability') return b.categoryScores.affordability - a.categoryScores.affordability;
    if (sortBy === 'commute') return (a.commuteEstimate.minutes ?? 999) - (b.commuteEstimate.minutes ?? 999);
    return b.matchScore - a.matchScore;
  });

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      {/* Rich Navy Header Banner */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
              <Compass className="w-3.5 h-3.5" /> Neighbourhood Match Finder
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Find the Best Area for Your Budget & Commute
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setWeightsOpen(true)}
              className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-300" />
              What Matters Most
            </button>
            <button
              type="button"
              onClick={() => runMatching(prefs, true)}
              className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              Save Preferences
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Filter Grid */}
      <div className="bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-slate-500 mb-1">Office / College</span>
            <select
              value={prefs.workplaceName}
              onChange={(e) => {
                const preset = WORKPLACE_PRESETS.find((w) => w.name === e.target.value);
                if (preset) {
                  const updated = {
                    ...prefs,
                    workplaceName: preset.name,
                    workplaceLat: preset.lat,
                    workplaceLng: preset.lng,
                  };
                  setPrefs(updated);
                  runMatching(updated, false);
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#2563EB]"
            >
              {WORKPLACE_PRESETS.map((w) => (
                <option key={w.name} value={w.name}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-slate-500 mb-1 tabular-nums">
              Max Rent: ₹{Number(prefs.monthlyBudgetMax).toLocaleString('en-IN')}
            </span>
            <div className="px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center">
              <input
                type="range"
                min={10000}
                max={65000}
                step={1000}
                value={prefs.monthlyBudgetMax}
                onChange={(e) => setPrefs({ ...prefs, monthlyBudgetMax: Number(e.target.value) })}
                onMouseUp={() => runMatching(prefs, false)}
                onTouchEnd={() => runMatching(prefs, false)}
                className="ss-slider"
              />
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-slate-500 mb-1 tabular-nums">
              Max Travel: {prefs.maxCommuteMinutes} mins
            </span>
            <div className="px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center">
              <input
                type="range"
                min={10}
                max={60}
                step={5}
                value={prefs.maxCommuteMinutes}
                onChange={(e) => setPrefs({ ...prefs, maxCommuteMinutes: Number(e.target.value) })}
                onMouseUp={() => runMatching(prefs, false)}
                onTouchEnd={() => runMatching(prefs, false)}
                className="ss-slider"
              />
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-slate-500 mb-1">Flat Size</span>
            <select
              value={prefs.preferredPropertyType}
              onChange={(e) => {
                const updated = { ...prefs, preferredPropertyType: e.target.value };
                setPrefs(updated);
                runMatching(updated, false);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
            >
              <option value="1BHK">1 BHK</option>
              <option value="2BHK">2 BHK</option>
              <option value="3BHK">3 BHK</option>
            </select>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-slate-500 mb-1">Who&apos;s Moving</span>
            <select
              value={prefs.householdStatus}
              onChange={(e) => {
                const updated = { ...prefs, householdStatus: e.target.value };
                setPrefs(updated);
                runMatching(updated, false);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
            >
              <option value="family">Family</option>
              <option value="bachelor">Working / Bachelor</option>
              <option value="student">Student</option>
            </select>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] font-semibold text-slate-500 mb-1">Commute By</span>
            <select
              value={prefs.transportMode}
              onChange={(e) => {
                const updated = { ...prefs, transportMode: e.target.value };
                setPrefs(updated);
                runMatching(updated, false);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800"
            >
              <option value="two_wheeler">Two-Wheeler</option>
              <option value="car">Car</option>
              <option value="transit">Bus / Transit</option>
              <option value="walk">Walking</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {savingMsg && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {savingMsg}
          </div>
        )}

        {/* Mobile List/Map Toggle */}
        <div className="lg:hidden flex items-center gap-2 mb-4 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              mobileView === 'list' ? 'bg-[#2563EB] text-white' : 'text-slate-600'
            }`}
          >
            <List className="w-4 h-4" /> List ({sortedRecommendations.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              mobileView === 'map' ? 'bg-[#2563EB] text-white' : 'text-slate-600'
            }`}
          >
            <MapIcon className="w-4 h-4" /> Map View
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Ranked Neighbourhoods */}
          <section className={`lg:col-span-6 space-y-3.5 ${mobileView === 'map' ? 'hidden lg:block' : 'block'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Top Neighbourhoods for You ({sortedRecommendations.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Ranked by your budget, commute, and local facilities
                </p>
              </div>

              <div className="flex items-center gap-2">
                {compareIds.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => navigate(`/compare?ids=${compareIds.join(',')}`)}
                    className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    Compare ({compareIds.length})
                  </button>
                )}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
                >
                  <option value="match">Best Overall Match</option>
                  <option value="affordability">Lowest Rent</option>
                  <option value="commute">Shortest Travel Time</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                Finding the best neighbourhoods for you...
              </div>
            ) : (
              <div className="space-y-3">
                {sortedRecommendations.map((item, idx) => {
                  const isSelected = item.localityId === selectedLocalityId;
                  const isSaved = savedIds.has(item.localityId);
                  const inCompare = compareIds.includes(item.localityId);
                  const isExpanded = Boolean(expandedBreakdown[item.localityId]);

                  return (
                    <div
                      key={item.localityId}
                      onClick={() => setSelectedLocalityId(item.localityId)}
                      className={`bg-white rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer space-y-3 ${
                        isSelected
                          ? 'border-[#2563EB] ring-2 ring-blue-500/15 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded-md tabular-nums">
                              #{idx + 1}
                            </span>
                            <h3 className="text-base font-bold text-slate-900">
                              {item.locality.name}, {item.locality.city}
                            </h3>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums pt-0.5">
                            {item.rentalEstimate && (
                              <span>
                                {item.rentalEstimate.propertyType}:{' '}
                                <strong className="text-slate-800 font-semibold">
                                  ₹{item.rentalEstimate.min.toLocaleString('en-IN')}–₹
                                  {item.rentalEstimate.max.toLocaleString('en-IN')}
                                </strong>
                              </span>
                            )}
                            {item.commuteEstimate.minutes !== null && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-amber-500" />
                                <strong className="text-slate-800 font-semibold">
                                  ~{item.commuteEstimate.minutes} mins
                                </strong>{' '}
                                ({item.commuteEstimate.distanceKm} km)
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="inline-flex items-baseline gap-1 px-2.5 sm:px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                            <span className="text-sm sm:text-base font-bold tabular-nums">{item.matchScore}%</span>
                            <span className="text-[10px] sm:text-[11px] font-medium">Match</span>
                          </div>
                        </div>
                      </div>

                      <p className="text-[13px] text-slate-600 leading-relaxed">{item.explanation}</p>

                      <div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedBreakdown((prev) => ({
                              ...prev,
                              [item.localityId]: !prev[item.localityId],
                            }));
                          }}
                          className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="w-3.5 h-3.5" /> Hide score details
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" /> See why it scored {item.matchScore}%
                            </>
                          )}
                        </button>

                        {isExpanded && (
                          <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3">
                            {Object.entries(item.categoryScores).map(([cat, score]) => (
                              <div key={cat} className="space-y-1">
                                <div className="flex justify-between text-[11px]">
                                  <span className="capitalize text-slate-500">{cat}</span>
                                  <span className="font-semibold text-slate-900 tabular-nums">
                                    {score}/100
                                  </span>
                                </div>
                                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[#2563EB] rounded-full"
                                    style={{ width: `${score}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div
                        className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleSave(item.localityId)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                              isSaved
                                ? 'bg-blue-50 border-[#2563EB] text-[#2563EB]'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            {isSaved ? 'Saved' : 'Save'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCompare(item.localityId)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                              inCompare
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <GitCompare className="w-3.5 h-3.5" />
                            {inCompare ? 'Selected' : 'Compare'}
                          </button>
                        </div>

                        <Link
                          to={`/properties?localityId=${item.localityId}`}
                          className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1"
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          View Flats →
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Sticky Map */}
          <section className={`lg:col-span-6 lg:sticky lg:top-20 space-y-3 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-xs font-semibold text-slate-700">Show on Map:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'hospital', label: 'Hospitals' },
                    { id: 'school', label: 'Schools' },
                    { id: 'grocery', label: 'Markets' },
                    { id: 'transit', label: 'Transit' },
                    { id: 'park', label: 'Parks' },
                  ].map((layer) => {
                    const active = visibleAmenities.includes(layer.id);
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() =>
                          setVisibleAmenities((prev) =>
                            prev.includes(layer.id)
                              ? prev.filter((x) => x !== layer.id)
                              : [...prev, layer.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {layer.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <InteractiveMap
                recommendations={sortedRecommendations}
                selectedLocalityId={selectedLocalityId}
                onSelectLocality={(id) => setSelectedLocalityId(id)}
                workplace={{
                  name: prefs.workplaceName,
                  lat: prefs.workplaceLat,
                  lng: prefs.workplaceLng,
                }}
                visibleAmenityTypes={visibleAmenities}
                heightClass="h-[420px] sm:h-[520px] lg:h-[580px]"
              />

              <div className="flex items-start gap-2 text-[11px] text-slate-500 px-1">
                <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>
                  Tap any area marker to view its match score and distance from your office.
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* User-Friendly Priority Weights Modal */}
      {weightsOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">What matters most to you?</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pick a quick preset or adjust how much each factor affects your match score.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeightsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Presets
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {WEIGHT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPrefs({ ...prefs, weights: preset.weights })}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-[#2563EB] hover:text-[#2563EB] text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3.5 border-t border-slate-100 pt-4">
              {[
                { key: 'affordability', label: 'Keeping Rent Low' },
                { key: 'commute', label: 'Short Office Commute' },
                { key: 'healthcare', label: 'Hospitals & Clinics Nearby' },
                { key: 'education', label: 'Schools & Colleges Nearby' },
                { key: 'connectivity', label: 'Bus & Transit Access' },
                { key: 'lifestyle', label: 'Parks, Markets & Vibe' },
                { key: 'safety', label: 'Neighbourhood Safety' },
              ].map((w) => (
                <div key={w.key} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{w.label}</span>
                    <span className="font-semibold text-[#2563EB] tabular-nums">
                      {priorityTag(prefs.weights[w.key])} ({prefs.weights[w.key]}%)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={5}
                    value={prefs.weights[w.key]}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        weights: { ...prefs.weights, [w.key]: Number(e.target.value) },
                      })
                    }
                    className="ss-slider"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPrefs({ ...prefs, weights: WEIGHT_PRESETS[0].weights })}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset to Balanced
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeightsOpen(false);
                  runMatching(prefs, true);
                }}
                className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                Apply & Update Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
