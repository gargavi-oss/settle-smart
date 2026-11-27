import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export default function InteractiveMap({
  recommendations = [],
  selectedLocalityId = null,
  onSelectLocality = () => {},
  workplace = { name: 'IT Park, Chandigarh', lat: 30.7285, lng: 76.8432 },
  visibleAmenityTypes = ['hospital', 'school', 'grocery'],
  showBoundaries = true,
  heightClass = 'h-[540px]',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [30.722, 76.755],
      zoom: 12,
      zoomControl: true,
    });

    const mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN;
    const tileUrl = mapboxToken
      ? `https://api.mapbox.com/styles/v1/mapbox/light-v11/tiles/{z}/{x}/{y}?access_token=${mapboxToken}`
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    L.tileLayer(tileUrl, {
      attribution: mapboxToken ? '© Mapbox © OpenStreetMap' : '© OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (workplace?.lat && workplace?.lng) {
      const wpIcon = L.divIcon({
        className: 'custom-wp-icon',
        html: `<div style="background:#D97706;color:#fff;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:700;white-space:nowrap;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.22);">Office: ${workplace.name || 'Workplace'}</div>`,
        iconSize: [140, 28],
        iconAnchor: [70, 14],
      });
      L.marker([workplace.lat, workplace.lng], { icon: wpIcon }).addTo(group);
    }

    const seenAmenities = new Set();

    recommendations.forEach((item) => {
      const loc = item.locality || item;
      if (!loc?.lat || !loc?.lng) return;

      const isSelected = loc.id === selectedLocalityId;
      const score = item.matchScore ?? null;

      if (showBoundaries && Array.isArray(loc.boundaryPolygon) && loc.boundaryPolygon.length >= 3) {
        L.polygon(loc.boundaryPolygon, {
          color: isSelected ? '#2563EB' : '#94A3B8',
          weight: isSelected ? 2.5 : 1,
          fillColor: isSelected ? '#2563EB' : '#CBD5E1',
          fillOpacity: isSelected ? 0.16 : 0.06,
        }).addTo(group);
      }

      if (isSelected && workplace?.lat && workplace?.lng) {
        L.polyline(
          [
            [loc.lat, loc.lng],
            [workplace.lat, workplace.lng],
          ],
          {
            color: '#D97706',
            weight: 2.5,
            dashArray: '6, 6',
            opacity: 0.85,
          }
        ).addTo(group);
      }

      const bg = isSelected ? '#2563EB' : '#0F172A';
      const label = score !== null ? `${loc.name} · ${score}%` : loc.name;
      const pinIcon = L.divIcon({
        className: 'custom-loc-icon',
        html: `<div style="background:${bg};color:#fff;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:600;white-space:nowrap;border:2px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.22);cursor:pointer;">${label}</div>`,
        iconSize: [130, 26],
        iconAnchor: [65, 13],
      });

      const marker = L.marker([loc.lat, loc.lng], { icon: pinIcon }).addTo(group);
      marker.on('click', () => onSelectLocality(loc.id));
      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;min-width:180px;">
          <div style="font-weight:700;font-size:13px;color:#0F172A;">${loc.name}, ${loc.city}</div>
          ${score !== null ? `<div style="color:#2563EB;font-weight:600;font-size:12px;margin-top:2px;">Match Score: ${score}%</div>` : ''}
          ${item.commuteEstimate?.minutes ? `<div style="color:#64748B;font-size:11px;margin-top:2px;">Est. Travel: ~${item.commuteEstimate.minutes} min</div>` : ''}
        </div>`
      );

      const amenities = item.nearbyAmenities || [];
      amenities.forEach((am) => {
        if (!visibleAmenityTypes.includes(am.category)) return;
        if (seenAmenities.has(am.id)) return;
        seenAmenities.add(am.id);

        const colorMap = {
          hospital: '#DC2626',
          school: '#2563EB',
          grocery: '#16A34A',
          transit: '#7C3AED',
          park: '#059669',
        };
        const badgeColor = colorMap[am.category] || '#475569';
        const amIcon = L.divIcon({
          className: 'custom-am-icon',
          html: `<div style="width:12px;height:12px;border-radius:9999px;background:${badgeColor};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6],
        });
        L.marker([am.lat, am.lng], { icon: amIcon })
          .addTo(group)
          .bindPopup(
            `<div style="font-family:Inter,sans-serif;">
              <div style="font-size:11px;text-transform:uppercase;font-weight:700;color:${badgeColor};">${am.category}</div>
              <div style="font-weight:600;font-size:12px;color:#0F172A;">${am.name}</div>
              <div style="font-size:11px;color:#64748B;">${am.address}</div>
            </div>`
          );
      });
    });

    if (selectedLocalityId) {
      const selected = recommendations.find((r) => (r.locality?.id || r.id) === selectedLocalityId);
      const loc = selected?.locality || selected;
      if (loc?.lat && loc?.lng) {
        map.panTo([loc.lat, loc.lng], { animate: true });
      }
    }
  }, [recommendations, selectedLocalityId, workplace, visibleAmenityTypes, showBoundaries, onSelectLocality]);

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-slate-100`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
