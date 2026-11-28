import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GitCompare, Check } from 'lucide-react';
import { apiRequest } from '../lib/api.js';

export default function ComparePage() {
  const [searchParams] = useSearchParams();
  const [allLocalities, setAllLocalities] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [compared, setCompared] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest('/localities').then((data) => {
      const locs = data.localities || [];
      setAllLocalities(locs);
      const paramIds = searchParams.get('ids')?.split(',').filter(Boolean);
      if (paramIds && paramIds.length >= 2) {
        setSelectedIds(paramIds.slice(0, 3));
      } else if (locs.length >= 2) {
        setSelectedIds([locs[0].id, locs[1].id]);
      }
    });
  }, [searchParams]);

  useEffect(() => {
    if (selectedIds.length < 2) return;
    setLoading(true);
    apiRequest('/matching/compare', {
      method: 'POST',
      body: { localityIds: selectedIds },
    })
      .then((data) => setCompared(data.comparedLocalities || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [selectedIds]);

  const toggleLocality = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 2 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      {/* Rich Navy Header */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-7">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
            <GitCompare className="w-3.5 h-3.5" /> Side-by-Side Comparison
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Compare Neighbourhoods</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
            Pick 2 or 3 neighbourhoods below to compare rent, commute time, and local facilities.
          </p>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap gap-2 shadow-2xs">
          {allLocalities.map((loc) => {
            const active = selectedIds.includes(loc.id);
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => toggleLocality(loc.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                {loc.name}, {loc.city}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
            Loading comparison...
          </div>
        ) : (
          compared.length >= 2 && (
            <>
              {/* Mobile Stacked Comparison Cards */}
              <div className="md:hidden space-y-4">
                {compared.map((c) => (
                  <div key={c.localityId} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-2xs">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {c.locality.name}, {c.locality.city}
                        </h3>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {c.rentalEstimate
                            ? `₹${c.rentalEstimate.min.toLocaleString('en-IN')} – ₹${c.rentalEstimate.max.toLocaleString('en-IN')}`
                            : 'N/A'}{' '}
                          · ~{c.commuteEstimate.minutes} mins
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold tabular-nums">
                        {c.matchScore}% Match
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      {['affordability', 'commute', 'healthcare', 'education', 'connectivity', 'lifestyle', 'safety'].map(
                        (cat) => (
                          <div key={cat} className="space-y-1">
                            <div className="flex justify-between text-[11px]">
                              <span className="capitalize text-slate-500">{cat}</span>
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {c.categoryScores[cat]}
                              </span>
                            </div>
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#2563EB] rounded-full"
                                style={{ width: `${c.categoryScores[cat]}%` }}
                              />
                            </div>
                          </div>
                        )
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed pt-1">{c.explanation}</p>
                  </div>
                ))}
              </div>

              {/* Desktop Comparison Table */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-x-auto shadow-2xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="p-5 text-xs font-semibold uppercase tracking-wider text-slate-400 w-56">
                        Comparison
                      </th>
                      {compared.map((item) => (
                        <th key={item.localityId} className="p-5 min-w-[230px]">
                          <div className="text-base font-bold text-slate-900">
                            {item.locality.name}, {item.locality.city}
                          </div>
                          <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold tabular-nums">
                            {item.matchScore}% Match
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    <tr>
                      <td className="p-5 font-medium text-slate-500">Estimated Rent Range</td>
                      {compared.map((c) => (
                        <td key={c.localityId} className="p-5 font-semibold text-slate-900 tabular-nums">
                          {c.rentalEstimate
                            ? `₹${c.rentalEstimate.min.toLocaleString('en-IN')} – ₹${c.rentalEstimate.max.toLocaleString('en-IN')}`
                            : 'N/A'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-5 font-medium text-slate-500">Estimated Travel Time</td>
                      {compared.map((c) => (
                        <td key={c.localityId} className="p-5 tabular-nums">
                          <span className="font-semibold text-slate-900">
                            ~{c.commuteEstimate.minutes} mins
                          </span>
                          <span className="block text-xs text-slate-500">
                            {c.commuteEstimate.distanceKm} km ({c.commuteEstimate.transportMode})
                          </span>
                        </td>
                      ))}
                    </tr>
                    {[
                      'affordability',
                      'commute',
                      'healthcare',
                      'education',
                      'connectivity',
                      'lifestyle',
                      'safety',
                    ].map((cat) => (
                      <tr key={cat} className="hover:bg-slate-50/60">
                        <td className="p-5 font-medium text-slate-500 capitalize">{cat}</td>
                        {compared.map((c) => (
                          <td key={c.localityId} className="p-5">
                            <div className="flex items-center gap-3">
                              <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#2563EB] rounded-full"
                                  style={{ width: `${c.categoryScores[cat]}%` }}
                                />
                              </div>
                              <span className="font-semibold text-slate-900 tabular-nums w-8 text-right">
                                {c.categoryScores[cat]}
                              </span>
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <td className="p-5 font-medium text-slate-500">Summary</td>
                      {compared.map((c) => (
                        <td key={c.localityId} className="p-5 text-xs text-slate-600 leading-relaxed">
                          {c.explanation}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
