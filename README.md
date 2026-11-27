# Settle Smart — Neighbourhood & Relocation SaaS (Chandigarh–Mohali Pilot)

Settle Smart is a full-stack relocation intelligence and rental marketplace platform with a **separate React.js frontend (`client/`)** and **Express.js backend (`server/`)** backed by a **persistent JSON relational store (`server/data/db.json`)**.

## Architecture

- **`client/`**: React 18, Vite, Tailwind CSS v4, React Router, Lucide Icons, Framer Motion, and Leaflet interactive maps (OpenStreetMap default, optional Mapbox tile layer via `VITE_MAPBOX_TOKEN`).
- **`server/`**: Node.js, Express.js, JWT authentication, `bcryptjs` password hashing, Zod validation, Multer local photo uploads, and a standalone deterministic matching engine (`server/src/services/matchingEngine.js`).
- **`server/data/db.json`**: Persistent relational store seeded with Chandigarh–Mohali pilot data (10 sectors, civic amenities, 6 rental listings, 5 demo accounts across all 4 roles).

## Deterministic Neighbourhood Matching Methodology

The matching engine (`server/src/services/matchingEngine.js`) computes independent `0–100` scores across 7 categories:
1. **Affordability** (compares 1BHK/2BHK/3BHK rental ranges against user's max monthly budget)
2. **Commute** (uses configured `ROUTING_API_KEY` when available; otherwise uses a clearly labelled Haversine + road-detour distance-based estimate)
3. **Healthcare** (radius-based proximity and availability of hospitals)
4. **Education** (radius-based proximity and availability of schools)
5. **Connectivity** (transit hub proximity, locality connectivity, walkability)
6. **Lifestyle** (alignment with family/bachelor/student status, parks, quiet residential, groceries)
7. **Safety** (structured safety index explicitly labelled as illustrative civic perception data)

Weights are normalised so their sum always equals `100%`, and:
`Final Match Score = Sum(Category Score × Normalised Weight)`.

## Quick Start

### 1. Start Backend (`server/`)
```bash
cd server
npm install
npm run seed
npm run dev
```
Backend runs at `http://localhost:5001`.

### 2. Start Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

### 3. Run Automated Tests
```bash
cd server
npm test
```

## Demo Accounts (Password: `Password123!`)
- **Tenant**: `aarav@settlesmart.in`
- **Landlord**: `rajesh.landlord@settlesmart.in`
- **Admin**: `admin@settlesmart.in`
- **Employer / HR**: `hr@techchandigarh.in`
# settle-smart
