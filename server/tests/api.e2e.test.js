import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { FakeDatabase } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { createApp } from '../src/app.js';

let tmpDir;
let db;
let app;

beforeAll(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'settle-smart-test-'));
  const dbPath = path.join(tmpDir, 'test-db.json');
  db = new FakeDatabase(dbPath);
  await seedDatabase(db, { force: true });
  app = createApp(db, { enableLogging: false });
});

afterAll(() => {
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('Settle Smart API Integration & Full 13-Step E2E Journey', () => {
  it('enforces RBAC: tenant cannot access admin or landlord dashboards, landlord cannot edit another landlord property', async () => {
    const tenantLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav@settlesmart.in', password: 'Password123!' });
    expect(tenantLogin.status).toBe(200);
    const tenantToken = tenantLogin.body.token;

    const adminAttempt = await request(app)
      .get('/api/dashboards/admin')
      .set('Authorization', `Bearer ${tenantToken}`);
    expect(adminAttempt.status).toBe(403);

    const landlordAttempt = await request(app)
      .get('/api/dashboards/landlord')
      .set('Authorization', `Bearer ${tenantToken}`);
    expect(landlordAttempt.status).toBe(403);

    // Landlord 1 tries to edit Landlord 2's property (prop-2)
    const landlord1Login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rajesh.landlord@settlesmart.in', password: 'Password123!' });
    expect(landlord1Login.status).toBe(200);
    const l1Token = landlord1Login.body.token;

    const editOther = await request(app)
      .patch('/api/properties/prop-2')
      .set('Authorization', `Bearer ${l1Token}`)
      .send({ monthlyRent: 10000 });
    expect(editOther.status).toBe(403);
  });

  it('supports forgot password and reset password flow', async () => {
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'aarav@settlesmart.in' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.devResetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: forgotRes.body.devResetToken, newPassword: 'NewPassword123!' });
    expect(resetRes.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav@settlesmart.in', password: 'NewPassword123!' });
    expect(loginNew.status).toBe(200);
  });

  it('executes the complete 13-step E2E Tenant -> Landlord journey with persisted DB records', async () => {
    // 1. Register a new tenant
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Priya Mehta',
      email: 'priya.e2e@settlesmart.in',
      password: 'Password123!',
      role: 'tenant',
      phone: '+91-9876500001',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('tenant');

    // 2. Log in as the new tenant
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'priya.e2e@settlesmart.in',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const tenantToken = loginRes.body.token;

    // 3 & 4. Complete onboarding & submit preferences
    const prefRes = await request(app)
      .post('/api/preferences')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send({
        monthlyBudgetMin: 18000,
        monthlyBudgetMax: 28000,
        workplaceName: 'IT Park, Chandigarh',
        workplaceLat: 30.7285,
        workplaceLng: 76.8432,
        maxCommuteMinutes: 30,
        transportMode: 'two_wheeler',
        householdStatus: 'family',
        preferredPropertyType: '2BHK',
        healthcarePriority: 5,
        schoolPriority: 4,
        groceryPriority: 4,
        transitPriority: 3,
        safetyPriority: 5,
        connectivityPriority: 4,
        lifestylePreferences: ['family_friendly', 'parks_recreation'],
        weights: {
          affordability: 30,
          commute: 25,
          healthcare: 15,
          education: 10,
          connectivity: 10,
          lifestyle: 5,
          safety: 5,
        },
      });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.preferences.monthlyBudgetMax).toBe(28000);

    // 5 & 6. Execute the actual matching algorithm & receive ranked localities
    const matchRes = await request(app)
      .post('/api/matching/recommendations')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send({});
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.resultId).toBeTruthy();
    expect(matchRes.body.recommendations.length).toBeGreaterThanOrEqual(5);
    expect(matchRes.body.recommendations[0].explanation).toBeTruthy();

    // Verify persisted match result can be fetched
    const savedMatchRes = await request(app)
      .get(`/api/matching/results/${matchRes.body.resultId}`)
      .set('Authorization', `Bearer ${tenantToken}`);
    expect(savedMatchRes.status).toBe(200);

    // 7. Open the map (fetch localities with real coordinates & boundaries)
    const locRes = await request(app).get('/api/localities');
    expect(locRes.status).toBe(200);
    expect(locRes.body.localities[0].lat).toBeTypeOf('number');
    expect(locRes.body.localities[0].boundaryPolygon.length).toBeGreaterThanOrEqual(4);

    // 8. Compare neighbourhoods side-by-side
    const loc1 = matchRes.body.recommendations[0].localityId;
    const loc2 = matchRes.body.recommendations[1].localityId;
    const compareRes = await request(app)
      .post('/api/matching/compare')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send({ localityIds: [loc1, loc2] });
    expect(compareRes.status).toBe(200);
    expect(compareRes.body.comparedLocalities.length).toBe(2);

    // 9. Save a locality
    const saveLocRes = await request(app)
      .post('/api/localities/loc-sec70-mohali/save')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send({ notes: 'Top choice for family' });
    expect(saveLocRes.status).toBe(201);

    // 10. Browse properties with search & filter
    const propsRes = await request(app)
      .get('/api/properties?localityId=loc-sec70-mohali&bhk=2&maxRent=30000');
    expect(propsRes.status).toBe(200);
    expect(propsRes.body.properties.length).toBeGreaterThanOrEqual(1);
    const targetPropertyId = propsRes.body.properties[0].id;

    // 11. Submit an enquiry
    const enqRes = await request(app)
      .post('/api/enquiries')
      .set('Authorization', `Bearer ${tenantToken}`)
      .send({
        propertyId: targetPropertyId,
        message: 'Hello, I would like to schedule a viewing for this 2BHK next week.',
        moveInDate: '2026-12-15',
      });
    expect(enqRes.status).toBe(201);
    const enquiryId = enqRes.body.enquiry.id;

    // 12. Log in as the landlord (Rajesh owns prop-1 in Sector 70)
    const landlordLogin = await request(app).post('/api/auth/login').send({
      email: 'rajesh.landlord@settlesmart.in',
      password: 'Password123!',
    });
    expect(landlordLogin.status).toBe(200);
    const landlordToken = landlordLogin.body.token;

    // 13. Landlord receives and manages the enquiry
    const landlordDash = await request(app)
      .get('/api/dashboards/landlord')
      .set('Authorization', `Bearer ${landlordToken}`);
    expect(landlordDash.status).toBe(200);
    const foundEnq = landlordDash.body.enquiries.find((e) => e.id === enquiryId);
    expect(foundEnq).toBeTruthy();
    expect(foundEnq.status).toBe('pending');

    const updateEnq = await request(app)
      .patch(`/api/enquiries/${enquiryId}`)
      .set('Authorization', `Bearer ${landlordToken}`)
      .send({
        status: 'accepted',
        landlordReply: 'Sure! Saturday 11 AM works well. See you at Sector 70.',
      });
    expect(updateEnq.status).toBe(200);
    expect(updateEnq.body.enquiry.status).toBe('accepted');

    // Verify tenant received a persistent notification for the enquiry update
    const tenantNotifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${tenantToken}`);
    expect(tenantNotifs.status).toBe(200);
    expect(tenantNotifs.body.notifications.some((n) => n.type === 'enquiry_status_updated')).toBe(true);
  });

  it('isolates data per user: new tenant, landlord, and employer never see another user records', async () => {
    // New Tenant should have empty preferences, saved items, and enquiries
    const newTenant = await request(app).post('/api/auth/register').send({
      name: 'Isolated Tenant',
      email: 'isolated.tenant@settlesmart.in',
      password: 'Password123!',
      role: 'tenant',
    });
    expect(newTenant.status).toBe(201);
    const tToken = newTenant.body.token;

    const [tPrefs, tSavedLocs, tSavedProps, tEnqs] = await Promise.all([
      request(app).get('/api/preferences').set('Authorization', `Bearer ${tToken}`),
      request(app).get('/api/localities/saved/list').set('Authorization', `Bearer ${tToken}`),
      request(app).get('/api/properties/saved/list').set('Authorization', `Bearer ${tToken}`),
      request(app).get('/api/enquiries').set('Authorization', `Bearer ${tToken}`),
    ]);
    expect(tPrefs.body.preferences).toBeNull();
    expect(tSavedLocs.body.savedLocalities).toEqual([]);
    expect(tSavedProps.body.savedProperties).toEqual([]);
    expect(tEnqs.body.enquiries).toEqual([]);

    // New Landlord should have 0 listings and 0 enquiries
    const newLandlord = await request(app).post('/api/auth/register').send({
      name: 'Isolated Landlord',
      email: 'isolated.landlord@settlesmart.in',
      password: 'Password123!',
      role: 'landlord',
    });
    expect(newLandlord.status).toBe(201);
    const lDash = await request(app)
      .get('/api/dashboards/landlord')
      .set('Authorization', `Bearer ${newLandlord.body.token}`);
    expect(lDash.status).toBe(200);
    expect(lDash.body.listings).toEqual([]);
    expect(lDash.body.enquiries).toEqual([]);

    // New Employer should see only their own company, never another employer's company
    const newEmp = await request(app).post('/api/auth/register').send({
      name: 'Isolated HR',
      email: 'isolated.hr@settlesmart.in',
      password: 'Password123!',
      role: 'employer',
      companyName: 'My Own Corp',
    });
    expect(newEmp.status).toBe(201);
    const eDash = await request(app)
      .get('/api/dashboards/employer')
      .set('Authorization', `Bearer ${newEmp.body.token}`);
    expect(eDash.status).toBe(200);
    expect(eDash.body.employer.companyName).toBe('My Own Corp');
  });
});
