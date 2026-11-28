import React, { useState, useEffect } from 'react';
import { Briefcase, MapPin, Users, IndianRupee } from 'lucide-react';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function EmployerDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setData(null);
    setLoading(true);
    apiRequest('/dashboards/employer')
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading Employer Relocation Hub...</div>;
  }

  const emp = data?.employer;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F1F5F9] pb-20 lg:pb-8">
      {/* Rich Navy Header */}
      <div className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white border-b border-slate-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-7">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 mb-1">
            <Briefcase className="w-3.5 h-3.5" /> Employer HR Portal
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Employee Relocation Hub</h1>
          <p className="text-sm text-slate-300 mt-0.5">
            {emp?.companyName} · {emp?.officeName}
          </p>
        </div>
      </div>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Relocating Employees</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {emp?.activeEmployeesCount ?? 0}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Monthly Housing Allowance</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              ₹{(emp?.relocationAllowanceInr || 0).toLocaleString('en-IN')}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Available Rentals</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {data?.availablePropertiesCount ?? 0}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-2xs">
          <h2 className="text-base font-bold text-slate-900">
            Recommended Neighbourhoods Near Your Office ({emp?.workplaceAddress})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(data?.recommendedForEmployees || []).map((rec) => (
              <div key={rec.localityId} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-slate-900">
                    {rec.locality.name}, {rec.locality.city}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold tabular-nums">
                    {rec.matchScore}%
                  </span>
                </div>
                <p className="text-xs text-slate-500 tabular-nums">
                  Commute: ~{rec.commuteEstimate.minutes} mins · 2BHK: ₹
                  {rec.rentalEstimate?.min.toLocaleString('en-IN')}–₹
                  {rec.rentalEstimate?.max.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">{rec.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
