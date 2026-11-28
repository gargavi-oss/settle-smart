import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin, SlidersHorizontal, Building2, CheckCircle2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [workplace, setWorkplace] = useState('IT Park, Chandigarh');
  const [budget, setBudget] = useState('30000');
  const [bhk, setBhk] = useState('2BHK');

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams({ workplace, budget, bhk });
    navigate(`/dashboard?${params.toString()}`);
  };

  return (
    <div className="bg-[#F1F5F9] pb-16 lg:pb-0">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#172554] text-white">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 sm:py-20">
          <div className="max-w-3xl space-y-5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-blue-200 bg-blue-500/20 border border-blue-400/30 px-3.5 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
              Smart Neighbourhood & Rental Finder · Live in Chandigarh & Mohali
            </span>

            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-[1.12] tracking-tight">
              Find the right neighbourhood to call home.
            </h1>

            <p className="text-sm sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Moving for work, college, or family? Compare neighbourhoods by monthly rent, commute
              time to your office, nearby hospitals, schools, and browse verified apartments for rent.
            </p>
          </div>

          {/* Quick Start Search Card */}
          <form
            onSubmit={handleQuickSearch}
            className="mt-8 sm:mt-10 bg-white text-slate-900 rounded-2xl p-3 sm:p-2.5 shadow-xl grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-2 items-center max-w-4xl"
          >
            <div className="md:col-span-5 px-3 sm:px-4 py-2 rounded-xl bg-slate-50 md:bg-transparent hover:bg-slate-50">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Where do you work or study?
              </label>
              <select
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
                className="w-full mt-0.5 text-sm font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="IT Park, Chandigarh">IT Park, Chandigarh</option>
                <option value="Sector 17 Commercial Hub">Sector 17 Commercial Hub</option>
                <option value="PGIMER / Sector 12">PGIMER / University Campus</option>
                <option value="QuarkCity / Industrial Area Mohali">QuarkCity, Mohali</option>
                <option value="Elante / Industrial Area Phase 1">Elante / Industrial Area</option>
              </select>
            </div>

            <div className="md:col-span-3 px-3 sm:px-4 py-2 rounded-xl bg-slate-50 md:bg-transparent hover:bg-slate-50 md:border-l border-slate-200">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Monthly Rent Budget
              </label>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full mt-0.5 text-sm font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer tabular-nums"
              >
                <option value="18000">Up to ₹18,000</option>
                <option value="25000">Up to ₹25,000</option>
                <option value="32000">Up to ₹32,000</option>
                <option value="45000">Up to ₹45,000</option>
                <option value="60000">Up to ₹60,000</option>
              </select>
            </div>

            <div className="md:col-span-2 px-3 sm:px-4 py-2 rounded-xl bg-slate-50 md:bg-transparent hover:bg-slate-50 md:border-l border-slate-200">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Flat Size
              </label>
              <select
                value={bhk}
                onChange={(e) => setBhk(e.target.value)}
                className="w-full mt-0.5 text-sm font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="1BHK">1 BHK</option>
                <option value="2BHK">2 BHK</option>
                <option value="3BHK">3 BHK</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                Search
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-4 sm:gap-5 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Personalised Area Scoring
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Real Commute & Rent Ranges
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Expanding to More Cities Soon
            </span>
            {!user && (
              <Link to="/login" className="text-white font-semibold underline underline-offset-4">
                Sign in as Tenant, Landlord, or Admin →
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200 border-t-4 border-t-[#2563EB] rounded-2xl p-6 space-y-2.5 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">1. Set Your Priorities</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Pick your office location, budget, and what matters most to you — like saving on rent,
              shorter travel time, or being close to schools and hospitals.
            </p>
          </div>

          <div className="bg-white border border-slate-200 border-t-4 border-t-[#059669] rounded-2xl p-6 space-y-2.5 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">2. Compare on the Map</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              See which neighbourhoods score highest for your lifestyle, inspect nearby amenities on
              the map, and compare areas side by side.
            </p>
          </div>

          <div className="bg-white border border-slate-200 border-t-4 border-t-[#D97706] rounded-2xl p-6 space-y-2.5 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">3. Connect With Landlords</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Browse available 1BHK, 2BHK, and 3BHK flats in your shortlisted areas and send
              viewing enquiries directly to property owners.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Regions */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pb-14">
        <div className="flex flex-wrap items-end justify-between gap-2 mb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Featured Neighbourhoods</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Currently available across our launch regions — tap any area to see your match score
            </p>
          </div>
          <Link to="/map" className="text-sm font-semibold text-[#2563EB] hover:underline">
            Open Map View →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { name: 'Sector 70', city: 'Mohali', rent: '₹21,000 – ₹29,000', tag: 'Great for Families', badge: 'bg-blue-50 text-[#2563EB]' },
            { name: 'Sector 22', city: 'Chandigarh', rent: '₹26,000 – ₹36,000', tag: 'Central & Connected', badge: 'bg-emerald-50 text-emerald-700' },
            { name: 'Manimajra (MHC)', city: 'Chandigarh', rent: '₹20,000 – ₹28,000', tag: 'Near IT Park', badge: 'bg-amber-50 text-amber-700' },
            { name: 'Sector 15', city: 'Chandigarh', rent: '₹22,000 – ₹31,000', tag: 'Student Friendly', badge: 'bg-violet-50 text-violet-700' },
          ].map((sec) => (
            <Link
              key={sec.name}
              to="/dashboard"
              className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-[#2563EB] hover:shadow-md transition-all space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">{sec.city}</span>
                <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${sec.badge}`}>
                  {sec.tag}
                </span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">{sec.name}</h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">Avg. 2BHK: {sec.rent}/mo</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>Settle Smart — Smart Neighbourhood & Rental Relocation Platform</span>
          <div className="flex items-center gap-4">
            <Link to="/dashboard" className="hover:text-slate-900">Find a Neighbourhood</Link>
            <Link to="/properties" className="hover:text-slate-900">Rentals</Link>
            <Link to="/compare" className="hover:text-slate-900">Compare</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
