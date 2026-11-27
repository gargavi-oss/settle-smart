import { describe, it, expect } from 'vitest';
import {
  normaliseWeights,
  calculateAffordabilityScore,
  calculateCommuteScore,
  calculateAmenityCategoryScore,
  scoreLocality,
  rankLocalities,
  DEFAULT_WEIGHTS,
} from '../src/services/matchingEngine.js';

describe('Neighbourhood Matching Engine (Deterministic Scoring)', () => {
  it('normalises weights so their sum always equals 1.0 (100%)', () => {
    const w = normaliseWeights({
      affordability: 50,
      commute: 50,
      healthcare: 20,
      education: 20,
      connectivity: 20,
      lifestyle: 20,
      safety: 20,
    });
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 5);
    expect(w.affordability).toBeCloseTo(0.25, 5);
  });

  it('falls back to DEFAULT_WEIGHTS when all weights are zero', () => {
    const w = normaliseWeights({
      affordability: 0,
      commute: 0,
      healthcare: 0,
      education: 0,
      connectivity: 0,
      lifestyle: 0,
      safety: 0,
    });
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1.0, 5);
    expect(w.affordability).toBeCloseTo(DEFAULT_WEIGHTS.affordability / 100, 5);
  });

  it('scores affordable localities higher than over-budget localities', () => {
    const affordableMetrics = { rent2BhkMin: 18000, rent2BhkMax: 24000 };
    const expensiveMetrics = { rent2BhkMin: 38000, rent2BhkMax: 52000 };
    const prefs = { monthlyBudgetMax: 28000, preferredPropertyType: '2BHK' };

    const a = calculateAffordabilityScore(affordableMetrics, prefs);
    const b = calculateAffordabilityScore(expensiveMetrics, prefs);

    expect(a.score).toBeGreaterThan(80);
    expect(b.score).toBeLessThan(35);
    expect(a.score).toBeGreaterThan(b.score);
  });

  it('calculates clearly labelled fallback commute estimates when routing API is unavailable', () => {
    const locality = { lat: 30.6942, lng: 76.7076 }; // Sector 70 Mohali
    const prefs = {
      workplaceLat: 30.7285,
      workplaceLng: 76.8432, // IT Park Chandigarh
      maxCommuteMinutes: 35,
      transportMode: 'two_wheeler',
    };
    const res = calculateCommuteScore(locality, prefs, null);
    expect(res.isFallbackEstimate).toBe(true);
    expect(res.method).toBe('fallback_distance_estimate');
    expect(res.estimatedMinutes).toBeGreaterThan(10);
    expect(res.score).toBeGreaterThanOrEqual(0);
    expect(res.score).toBeLessThanOrEqual(100);
  });

  it('scores amenity proximity higher when closer amenities exist', () => {
    const closeAmenities = [
      { category: 'hospital', distanceKm: 1.1 },
      { category: 'hospital', distanceKm: 2.5 },
    ];
    const farAmenities = [{ category: 'hospital', distanceKm: 5.8 }];

    const closeScore = calculateAmenityCategoryScore(closeAmenities, 'hospital', 5);
    const farScore = calculateAmenityCategoryScore(farAmenities, 'hospital', 5);

    expect(closeScore.score).toBeGreaterThan(farScore.score);
  });

  it('handles missing metrics and missing coordinates gracefully without NaN', () => {
    const result = scoreLocality({
      locality: { id: 'loc-empty', name: 'Test Sector', city: 'Mohali', lat: null, lng: null },
      metrics: null,
      nearbyAmenities: [],
      preferences: { monthlyBudgetMax: 25000 },
    });

    expect(Number.isFinite(result.matchScore)).toBe(true);
    expect(result.matchScore).toBeGreaterThanOrEqual(0);
    expect(result.matchScore).toBeLessThanOrEqual(100);
    expect(result.missingDataFlags.length).toBeGreaterThan(0);
    expect(result.dataCompletenessPct).toBeLessThan(70);
  });

  it('is 100% deterministic for identical inputs', () => {
    const input = {
      localities: [
        { id: 'l1', name: 'Sector 70', city: 'Mohali', lat: 30.6942, lng: 76.7076 },
        { id: 'l2', name: 'Sector 22', city: 'Chandigarh', lat: 30.7333, lng: 76.7746 },
      ],
      metricsByLocalityId: {
        l1: { rent2BhkMin: 21000, rent2BhkMax: 29000, safetyScore: 84, connectivityScore: 83, walkabilityScore: 82, familyFriendlyScore: 90, dataCompletenessPct: 95 },
        l2: { rent2BhkMin: 26000, rent2BhkMax: 36000, safetyScore: 86, connectivityScore: 95, walkabilityScore: 92, familyFriendlyScore: 84, dataCompletenessPct: 96 },
      },
      amenitiesByLocalityId: {
        l1: [{ category: 'hospital', distanceKm: 1.9 }, { category: 'school', distanceKm: 2.1 }],
        l2: [{ category: 'hospital', distanceKm: 3.1 }, { category: 'school', distanceKm: 1.5 }],
      },
      preferences: {
        monthlyBudgetMax: 30000,
        workplaceLat: 30.7285,
        workplaceLng: 76.8432,
        maxCommuteMinutes: 30,
        transportMode: 'two_wheeler',
        householdStatus: 'family',
        preferredPropertyType: '2BHK',
        weights: DEFAULT_WEIGHTS,
      },
    };

    const run1 = rankLocalities(input);
    const run2 = rankLocalities(input);
    expect(run1).toEqual(run2);
  });
});
