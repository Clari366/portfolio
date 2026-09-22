import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { AppModule } from '../src/app.module.js';

describe('Construction HRM API End-to-End Suite', () => {
  let app: INestApplication;
  let token: string;
  let orgId: string;
  let projectId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  // 1. Authentication
  it('POST /auth/login - should authenticate admin and return JWT with memberships', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'admin@construction.com',
        password: 'password123',
      })
      .expect(201);

    expect(response.body).toHaveProperty('access_token');
    expect(response.body).toHaveProperty('user');
    expect(response.body.user.email).toBe('admin@construction.com');
    expect(response.body.user.memberships.length).toBeGreaterThan(0);

    token = response.body.access_token;
    orgId = response.body.user.memberships[0].organizationId;
    expect(orgId).toBeDefined();
  });

  it('GET /auth/me - should return authenticated user profile with organizationId', async () => {
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.email).toBe('admin@construction.com');
    expect(response.body.organizationId).toBe(orgId);
  });

  // 2. Organizations
  it('GET /organizations/me - should return current tenant organization with relation counts', async () => {
    const response = await request(app.getHttpServer())
      .get('/organizations/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.name).toBe('Apex Builders & Infrastructure Ltd');
    expect(response.body._count).toHaveProperty('employees');
    expect(response.body._count.employees).toBeGreaterThanOrEqual(12);
  });

  // 3. Contractors & Trades
  it('GET /contractors - should list active labour contractors', async () => {
    const response = await request(app.getHttpServer())
      .get('/contractors')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(2);
    expect(response.body[0]).toHaveProperty('name');
    expect(response.body[0]).toHaveProperty('_count');
  });

  it('GET /trades - should list all construction trades', async () => {
    const response = await request(app.getHttpServer())
      .get('/trades')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(8);
  });

  // 4. Employees
  it('GET /employees - should return 12 workers with trades and contractors', async () => {
    const response = await request(app.getHttpServer())
      .get('/employees')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThanOrEqual(12);
    expect(response.body[0]).toHaveProperty('code');
    expect(response.body[0]).toHaveProperty('dailyRate');
  });

  // 5. Projects & Labour Cost
  it('GET /projects - should return projects with geofenced sites', async () => {
    const response = await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThanOrEqual(2);
    const projectWithSites = response.body.find((p: any) => p.sites && p.sites.length > 0) || response.body[0];
    expect(projectWithSites.sites.length).toBeGreaterThan(0);
    expect(projectWithSites.sites[0]).toHaveProperty('radiusMeters');

    projectId = projectWithSites.id;
  });

  it('GET /projects/:id/labour-cost - should compute project labour cost aggregation', async () => {
    const response = await request(app.getHttpServer())
      .get(`/projects/${projectId}/labour-cost`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toHaveProperty('totalLabourCost');
    expect(response.body).toHaveProperty('directLabourCost');
    expect(response.body).toHaveProperty('contractorLabourCost');
    expect(response.body).toHaveProperty('breakdownByTrade');
  });

  // 6. Shifts & Rosters
  it('GET /shifts/templates - should return shift templates', async () => {
    const response = await request(app.getHttpServer())
      .get('/shifts/templates')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(3);
  });

  it('GET /shifts/rosters - should return rosters for the organization', async () => {
    const response = await request(app.getHttpServer())
      .get('/shifts/rosters')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
  });

  // 7. Attendance & Muster Summary
  it('GET /attendance/daily - should return daily attendance records', async () => {
    const response = await request(app.getHttpServer())
      .get('/attendance/daily')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
  });

  it('GET /attendance/muster-summary - should return turnout metrics and trade breakdown', async () => {
    const response = await request(app.getHttpServer())
      .get('/attendance/muster-summary')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toHaveProperty('totalHeadcount');
    expect(response.body).toHaveProperty('presentCount');
    expect(response.body).toHaveProperty('directLabour');
    expect(response.body).toHaveProperty('contractorLabour');
    expect(response.body).toHaveProperty('tradeBreakdown');
    expect(response.body.totalHeadcount).toBeGreaterThanOrEqual(12);
  });

  // 8. Exceptions
  it('GET /exceptions - should return attendance exceptions', async () => {
    const response = await request(app.getHttpServer())
      .get('/exceptions')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
  });

  // 9. Leave
  it('GET /leave/requests - should return leave requests', async () => {
    const response = await request(app.getHttpServer())
      .get('/leave/requests')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(2);
  });

  // 10. Planning & Forecasting
  it('GET /planning/requirements - should return workforce requirements', async () => {
    const response = await request(app.getHttpServer())
      .get('/planning/requirements')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(4);
  });

  it('GET /planning/forecast - should return workforce variance and shortage/surplus status', async () => {
    const response = await request(app.getHttpServer())
      .get('/planning/forecast')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(4);
    expect(response.body[0]).toHaveProperty('variance');
    expect(response.body[0]).toHaveProperty('status');
  });

  // 11. Payroll & Advances
  it('GET /payroll/runs - should return completed payroll runs', async () => {
    const response = await request(app.getHttpServer())
      .get('/payroll/runs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(1);
    expect(response.body[0].status).toBe('COMPLETED');
  });

  it('GET /payroll/advances - should return salary advances', async () => {
    const response = await request(app.getHttpServer())
      .get('/payroll/advances')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(1);
  });

  // 12. Documents & Compliance
  it('GET /documents/expiring - should return expiring identity/medical certs and safety training', async () => {
    const response = await request(app.getHttpServer())
      .get('/documents/expiring')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toHaveProperty('expiringDocuments');
    expect(response.body).toHaveProperty('expiringTraining');
    expect(response.body.expiringDocuments.length).toBeGreaterThan(0);
    expect(response.body.expiringTraining.length).toBeGreaterThan(0);
  });

  // 13. Notifications
  it('GET /notifications - should return system notifications', async () => {
    const response = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(3);
  });
});
