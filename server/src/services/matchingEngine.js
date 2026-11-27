/**
 * Settle Smart — Deterministic Neighbourhood Matching Engine
 *
 * Independent backend module that computes explainable 0–100 scores across 7 categories:
 * 1. Affordability
 * 2. Commute convenience
 * 3. Healthcare accessibility
 * 4. Education accessibility
 * 5. Public transport connectivity
 * 6. Lifestyle compatibility
 * 7. Safety information
 *
 * All weights are normalised to sum to 100%.
 * Final Match Score = Sum(Category Score * Normalised Weight)
 */

export const DEFAULT_WEIGHTS = {
  affordability: 25,
  commute: 25,
  healthcare: 15,
  education: 10,
  connectivity: 10,
  lifestyle: 10,
  safety: 5,
};

const TRANSPORT_SPEED_KMH = {
  car: 28,
  two_wheeler: 32,
  transit: 20,
  walk: 5,
};

const ROAD_DETOUR_FACTOR = 1.28;

export function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number' ||
    Number.isNaN(lat1) ||
    Number.isNaN(lng1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lng2)
  ) {
    return null;
  }
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Normalises a weight map so all 7 category weights are non-negative and sum to 1.0 (100%).
 * If all inputs are 0 or invalid, falls back to DEFAULT_WEIGHTS.
 */
export function normaliseWeights(rawWeights = {}) {
  const keys = Object.keys(DEFAULT_WEIGHTS);
  const cleaned = {};
  let sum = 0;

  for (const key of keys) {
    const val = Number(rawWeights[key]);
    const safeVal = Number.isFinite(val) && val >= 0 ? val : DEFAULT_WEIGHTS[key];
    cleaned[key] = safeVal;
    sum += safeVal;
  }

  if (sum <= 0) {
    const fallbackSum = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
    const normalisedFallback = {};
    for (const key of keys) {
      normalisedFallback[key] = DEFAULT_WEIGHTS[key] / fallbackSum;
    }
    return normalisedFallback;
  }

  const normalised = {};
  for (const key of keys) {
    normalised[key] = cleaned[key] / sum;
  }
  return normalised;
}

/**
 * Selects the rental range [min, max] for the user's preferred property type.
 */
export function getRentalRangeForPropertyType(metrics, preferredPropertyType = '2BHK') {
  if (!metrics) return { min: null, max: null, propertyType: preferredPropertyType };

  const type = String(preferredPropertyType || '2BHK').toUpperCase();
  let min = metrics.rent2BhkMin;
  let max = metrics.rent2BhkMax;

  if (type === '1BHK' || type === 'STUDIO') {
    min = metrics.rent1BhkMin;
    max = metrics.rent1BhkMax;
  } else if (type === '3BHK' || type === 'VILLA') {
    min = metrics.rent3BhkMin;
    max = metrics.rent3BhkMax;
  }

  if (typeof min !== 'number' || typeof max !== 'number') {
    return { min: null, max: null, propertyType: type };
  }
  return { min, max, propertyType: type };
}

/**
 * Affordability Score (0–100):
 * Compares the locality's rental range [rentMin, rentMax] against the user's max budget.
 * - Full range within budget -> 80–100 (more affordable = higher score)
 * - Budget falls inside [rentMin, rentMax] -> 55–80 proportional to overlap
 * - Budget below rentMin -> decays smoothly; >40% over budget -> near 0
 */
export function calculateAffordabilityScore(metrics, preferences) {
  const maxBudget = Number(preferences?.monthlyBudgetMax);
  if (!Number.isFinite(maxBudget) || maxBudget <= 0) {
    return { score: 50, missingData: true, rentRange: null };
  }

  const range = getRentalRangeForPropertyType(metrics, preferences?.preferredPropertyType);
  if (range.min === null || range.max === null) {
    return { score: 50, missingData: true, rentRange: null };
  }

  const midRent = (range.min + range.max) / 2;
  let score;

  if (range.max <= maxBudget) {
    // Entire range fits comfortably within budget; reward extra headroom up to 100
    const headroomRatio = (maxBudget - midRent) / maxBudget;
    score = 82 + clamp(headroomRatio * 36, 0, 18);
  } else if (range.min <= maxBudget) {
    // Budget overlaps the rental range
    const coverage = (maxBudget - range.min) / Math.max(1, range.max - range.min);
    score = 55 + coverage * 27;
  } else {
    // Even minimum rent exceeds budget
    const overRatio = (range.min - maxBudget) / maxBudget;
    score = Math.max(0, 55 - overRatio * 110);
  }

  return {
    score: Math.round(clamp(score)),
    missingData: false,
    rentRange: { min: range.min, max: range.max, propertyType: range.propertyType },
  };
}

/**
 * Commute Score (0–100) + Travel-Time Estimate:
 * Uses configured routing API when available; otherwise uses a clearly labelled
 * distance-based fallback estimate (Haversine * road detour factor / mode speed).
 */
export function calculateCommuteScore(locality, preferences, routingResult = null) {
  const wLat = Number(preferences?.workplaceLat);
  const wLng = Number(preferences?.workplaceLng);
  const maxCommute = Number(preferences?.maxCommuteMinutes) || 30;
  const mode = preferences?.transportMode || 'two_wheeler';

  let distanceKm = haversineDistanceKm(locality?.lat, locality?.lng, wLat, wLng);
  let estimatedMinutes = null;
  let method = 'fallback_distance_estimate';
  let isFallbackEstimate = true;

  if (routingResult && typeof routingResult.durationMinutes === 'number') {
    estimatedMinutes = Math.round(routingResult.durationMinutes);
    distanceKm = routingResult.distanceKm ?? distanceKm;
    method = routingResult.provider || 'routing_api';
    isFallbackEstimate = false;
  } else if (distanceKm !== null) {
    const roadKm = distanceKm * ROAD_DETOUR_FACTOR;
    const speedKmh = TRANSPORT_SPEED_KMH[mode] || TRANSPORT_SPEED_KMH.two_wheeler;
    // Add 3 mins fixed signal/parking overhead
    estimatedMinutes = Math.max(4, Math.round((roadKm / speedKmh) * 60 + 3));
  }

  if (estimatedMinutes === null) {
    return {
      score: 50,
      estimatedMinutes: null,
      distanceKm: null,
      method: 'missing_coordinates',
      isFallbackEstimate: true,
      missingData: true,
    };
  }

  let score;
  if (estimatedMinutes <= maxCommute) {
    const ratio = estimatedMinutes / maxCommute;
    score = 100 - ratio * 25; // 75–100 if within limit
  } else {
    const overMinutes = estimatedMinutes - maxCommute;
    score = Math.max(0, 75 - overMinutes * 2.5);
  }

  return {
    score: Math.round(clamp(score)),
    estimatedMinutes,
    distanceKm: distanceKm !== null ? Number(distanceKm.toFixed(2)) : null,
    method,
    isFallbackEstimate,
    missingData: false,
  };
}

/**
 * Amenity Category Score (0–100) for 'hospital', 'school', 'grocery', 'transit', 'park'.
 * Evaluates count within 4.5 km and nearest distance.
 */
export function calculateAmenityCategoryScore(nearbyAmenities, category, priorityLevel = 3) {
  const matching = (nearbyAmenities || []).filter((a) => a.category === category);
  if (matching.length === 0) {
    // Missing or no nearby amenities in radius -> low baseline rather than crashing
    return { score: 28, count: 0, nearestKm: null, missingData: nearbyAmenities == null };
  }

  const sorted = [...matching].sort((a, b) => a.distanceKm - b.distanceKm);
  const nearestKm = sorted[0].distanceKm;

  // Proximity score: <=1 km -> 100, 3 km -> 70, 6 km -> 35
  const proximityScore = clamp(105 - nearestKm * 12, 25, 100);
  // Availability bonus for multiple options within 5 km
  const within5Km = sorted.filter((a) => a.distanceKm <= 5).length;
  const countBonus = clamp(within5Km * 8, 0, 24);

  // Subtle calibration by user priority (1–5) so high-priority amenities differentiate more
  const rawScore = proximityScore * 0.8 + countBonus * 0.85;
  const priorityMultiplier = priorityLevel >= 4 ? 1.0 : 0.96;

  return {
    score: Math.round(clamp(rawScore * priorityMultiplier)),
    count: matching.length,
    nearestKm,
    missingData: false,
  };
}

/**
 * Connectivity Score (0–100):
 * Combines locality connectivity metric, transit amenity proximity, and walkability.
 */
export function calculateConnectivityScore(metrics, nearbyAmenities, preferences) {
  const transitResult = calculateAmenityCategoryScore(
    nearbyAmenities,
    'transit',
    preferences?.transitPriority || 3
  );
  const metricConn = typeof metrics?.connectivityScore === 'number' ? metrics.connectivityScore : null;
  const walkability = typeof metrics?.walkabilityScore === 'number' ? metrics.walkabilityScore : null;

  if (metricConn === null && walkability === null && transitResult.count === 0) {
    return { score: 50, missingData: true };
  }

  const parts = [];
  if (metricConn !== null) parts.push({ val: metricConn, w: 0.45 });
  if (walkability !== null) parts.push({ val: walkability, w: 0.25 });
  parts.push({ val: transitResult.score, w: 0.30 });

  const totalW = parts.reduce((acc, p) => acc + p.w, 0);
  const weighted = parts.reduce((acc, p) => acc + p.val * p.w, 0) / totalW;

  return {
    score: Math.round(clamp(weighted)),
    missingData: metricConn === null,
  };
}

/**
 * Lifestyle Compatibility Score (0–100):
 * Matches householdStatus (family/bachelor/student) + lifestylePreferences + park/grocery access.
 */
export function calculateLifestyleScore(metrics, nearbyAmenities, preferences) {
  if (!metrics) {
    return { score: 50, missingData: true };
  }

  const status = preferences?.householdStatus || 'family';
  let statusScore = metrics.familyFriendlyScore ?? 70;
  if (status === 'bachelor') statusScore = metrics.bachelorFriendlyScore ?? 70;
  if (status === 'student') statusScore = metrics.studentFriendlyScore ?? 70;

  const lifestylePrefs = Array.isArray(preferences?.lifestylePreferences)
    ? preferences.lifestylePreferences
    : [];

  const parkResult = calculateAmenityCategoryScore(nearbyAmenities, 'park', 3);
  const groceryResult = calculateAmenityCategoryScore(
    nearbyAmenities,
    'grocery',
    preferences?.groceryPriority || 3
  );

  let prefAlignment = statusScore;
  const factors = [statusScore];

  if (lifestylePrefs.includes('quiet_residential')) {
    factors.push(metrics.quietResidentialScore ?? 70);
  }
  if (lifestylePrefs.includes('parks_recreation')) {
    factors.push(metrics.greenCoverScore ?? 75, parkResult.score);
  }
  if (lifestylePrefs.includes('walkable_markets')) {
    factors.push(metrics.walkabilityScore ?? 75, groceryResult.score);
  }

  prefAlignment = factors.reduce((a, b) => a + b, 0) / factors.length;

  return {
    score: Math.round(clamp(prefAlignment * 0.8 + groceryResult.score * 0.2)),
    missingData: false,
  };
}

/**
 * Safety Score (0–100):
 * Uses sourced/illustrative safety score with explicit missing-data handling.
 */
export function calculateSafetyScore(metrics) {
  if (!metrics || typeof metrics.safetyScore !== 'number') {
    return {
      score: 50,
      missingData: true,
      isIllustrative: true,
      note: 'Safety data unavailable for this locality.',
    };
  }

  return {
    score: Math.round(clamp(metrics.safetyScore)),
    missingData: false,
    isIllustrative: Boolean(metrics.safetyIsIllustrative ?? metrics.isIllustrative),
    note: metrics.safetySourceNote || 'Illustrative safety indicator; not official crime statistics.',
  };
}

/**
 * Generates deterministic, human-readable explanation grounded in actual scores & metrics.
 */
export function buildExplanation(locality, categoryScores, details, preferences) {
  const strengths = [];
  const caveats = [];

  if (categoryScores.affordability >= 80 && details.rentRange) {
    strengths.push(
      `estimated ${details.rentRange.propertyType} rent (₹${details.rentRange.min.toLocaleString('en-IN')}–₹${details.rentRange.max.toLocaleString('en-IN')}/mo) fits your ₹${Number(preferences.monthlyBudgetMax).toLocaleString('en-IN')} budget`
    );
  } else if (categoryScores.affordability < 55 && details.rentRange) {
    caveats.push(
      `typical ${details.rentRange.propertyType} rent (₹${details.rentRange.min.toLocaleString('en-IN')}+) stretches above your budget`
    );
  }

  if (details.commute.estimatedMinutes !== null) {
    if (details.commute.estimatedMinutes <= (preferences.maxCommuteMinutes || 30)) {
      strengths.push(
        `estimated ~${details.commute.estimatedMinutes}-min commute is within your ${preferences.maxCommuteMinutes || 30}-min limit`
      );
    } else {
      caveats.push(
        `estimated ~${details.commute.estimatedMinutes}-min commute exceeds your ${preferences.maxCommuteMinutes || 30}-min preference`
      );
    }
  }

  if (categoryScores.healthcare >= 75) {
    strengths.push('strong healthcare access nearby');
  }
  if (categoryScores.education >= 75 && (preferences.schoolPriority >= 3 || preferences.householdStatus === 'family')) {
    strengths.push('good school proximity');
  }
  if (categoryScores.connectivity >= 80) {
    strengths.push('reliable transit connectivity');
  }

  const prefix = `${locality.name} (${locality.city}) is recommended because `;
  if (strengths.length > 0 && caveats.length === 0) {
    return `${prefix}${strengths.join(', ')}.`;
  }
  if (strengths.length > 0 && caveats.length > 0) {
    return `${prefix}${strengths.join(', ')}; however, ${caveats.join(' and ')}.`;
  }
  return `${locality.name} (${locality.city}) offers a balanced baseline across your selected criteria${caveats.length ? `, though ${caveats.join(' and ')}` : ''}.`;
}

/**
 * Evaluates a single locality against user preferences.
 */
export function scoreLocality({ locality, metrics, nearbyAmenities, preferences, routingResult = null }) {
  const weights = normaliseWeights(preferences?.weights);

  const afford = calculateAffordabilityScore(metrics, preferences);
  const commute = calculateCommuteScore(locality, preferences, routingResult);
  const healthcare = calculateAmenityCategoryScore(nearbyAmenities, 'hospital', preferences?.healthcarePriority || 3);
  const education = calculateAmenityCategoryScore(nearbyAmenities, 'school', preferences?.schoolPriority || 3);
  const connectivity = calculateConnectivityScore(metrics, nearbyAmenities, preferences);
  const lifestyle = calculateLifestyleScore(metrics, nearbyAmenities, preferences);
  const safety = calculateSafetyScore(metrics);

  const categoryScores = {
    affordability: afford.score,
    commute: commute.score,
    healthcare: healthcare.score,
    education: education.score,
    connectivity: connectivity.score,
    lifestyle: lifestyle.score,
    safety: safety.score,
  };

  const rawFinal =
    categoryScores.affordability * weights.affordability +
    categoryScores.commute * weights.commute +
    categoryScores.healthcare * weights.healthcare +
    categoryScores.education * weights.education +
    categoryScores.connectivity * weights.connectivity +
    categoryScores.lifestyle * weights.lifestyle +
    categoryScores.safety * weights.safety;

  const finalScore = Math.round(clamp(rawFinal));

  const missingCategories = [
    afford.missingData && 'affordability',
    commute.missingData && 'commute',
    healthcare.missingData && 'healthcare',
    education.missingData && 'education',
    connectivity.missingData && 'connectivity',
    lifestyle.missingData && 'lifestyle',
    safety.missingData && 'safety',
  ].filter(Boolean);

  const baseCompleteness = metrics?.dataCompletenessPct ?? 70;
  const adjustedCompleteness = Math.max(25, Math.round(baseCompleteness - missingCategories.length * 8));

  const explanation = buildExplanation(
    locality,
    categoryScores,
    { rentRange: afford.rentRange, commute },
    preferences || {}
  );

  return {
    localityId: locality.id,
    locality: {
      id: locality.id,
      name: locality.name,
      sectorCode: locality.sectorCode,
      city: locality.city,
      state: locality.state,
      lat: locality.lat,
      lng: locality.lng,
      description: locality.description,
      boundaryPolygon: locality.boundaryPolygon || [],
      isVerified: locality.isVerified,
      dataFreshnessNote: locality.dataFreshnessNote,
      lastUpdatedAt: locality.lastUpdatedAt,
    },
    matchScore: finalScore,
    categoryScores,
    normalisedWeights: Object.fromEntries(
      Object.entries(weights).map(([k, v]) => [k, Number((v * 100).toFixed(1))])
    ),
    commuteEstimate: {
      minutes: commute.estimatedMinutes,
      distanceKm: commute.distanceKm,
      method: commute.method,
      isFallbackEstimate: commute.isFallbackEstimate,
      transportMode: preferences?.transportMode || 'two_wheeler',
    },
    rentalEstimate: afford.rentRange
      ? {
          min: afford.rentRange.min,
          max: afford.rentRange.max,
          propertyType: afford.rentRange.propertyType,
          isIllustrative: Boolean(metrics?.isIllustrative ?? true),
        }
      : null,
    safetyInfo: {
      score: safety.score,
      isIllustrative: safety.isIllustrative,
      note: safety.note,
    },
    nearbyAmenities: (nearbyAmenities || []).slice(0, 8),
    explanation,
    dataCompletenessPct: adjustedCompleteness,
    missingDataFlags: missingCategories,
  };
}

/**
 * Ranks all localities deterministically for a given preferences payload.
 */
export function rankLocalities({ localities, metricsByLocalityId, amenitiesByLocalityId, preferences, routingResultsByLocalityId = {} }) {
  const scored = localities.map((locality) =>
    scoreLocality({
      locality,
      metrics: metricsByLocalityId[locality.id] || null,
      nearbyAmenities: amenitiesByLocalityId[locality.id] || [],
      preferences,
      routingResult: routingResultsByLocalityId[locality.id] || null,
    })
  );

  // Deterministic tie-breaking: matchScore desc, then commuteEstimate asc, then locality name asc
  scored.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    const ca = a.commuteEstimate.minutes ?? 999;
    const cb = b.commuteEstimate.minutes ?? 999;
    if (ca !== cb) return ca - cb;
    return a.locality.name.localeCompare(b.locality.name);
  });

  return scored;
}
