import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./lib/firebase-admin.js', () => ({
  firebaseAuth: {
    verifyIdToken: vi.fn(),
  },
}));

vi.mock('./lib/prisma.js', () => ({
  prisma: {
    $transaction: vi.fn(),
    emailVerification: {
      delete: vi.fn(),
      findUnique: vi.fn(),
    },
    user: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

import { app } from './app.js';
import { CURRENT_TERMS_VERSION } from './lib/agreements.js';
import { firebaseAuth } from './lib/firebase-admin.js';
import { prisma } from './lib/prisma.js';

const verifyIdToken = vi.mocked(firebaseAuth.verifyIdToken);
const createUser = vi.mocked(prisma.user.create);
const findUniqueUser = vi.mocked(prisma.user.findUnique);
const findVerification = vi.mocked(prisma.emailVerification.findUnique);
const deleteVerification = vi.mocked(prisma.emailVerification.delete);
const transaction = vi.mocked(prisma.$transaction);

describe('POST /users', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    transaction.mockImplementation(((operations: Promise<unknown>[]) =>
      Promise.all(operations)) as never);
    // A hiker who just entered the emailed code.
    findVerification.mockResolvedValue({
      email: 'hiker@example.com',
      verifiedAt: new Date(),
    } as never);
  });

  it('creates a HIKER profile from verified token claims', async () => {
    verifyIdToken.mockResolvedValue({
      email: 'Hiker@Example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    createUser.mockResolvedValue({
      createdAt: new Date('2026-09-19T00:00:00.000Z'),
      email: 'hiker@example.com',
      firebaseUid: 'firebase-hiker-uid',
      fullName: 'Trail Hiker',
      id: 'user-id',
      role: 'HIKER',
      updatedAt: new Date('2026-09-19T00:00:00.000Z'),
    } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({
        email: 'attacker@example.com',
        firebaseUid: 'attacker-uid',
        fullName: 'Forged Name',
        firstName: ' Juan ',
        middleName: 'Santos',
        lastName: 'Dela  Cruz',
        suffix: 'Jr.',
        birthDate: '1998-05-20',
        role: 'COORDINATOR',
        acceptedTermsVersion: CURRENT_TERMS_VERSION,
      });

    expect(response.status).toBe(201);
    expect(createUser).toHaveBeenCalledWith({
      data: {
        email: 'hiker@example.com',
        firebaseUid: 'firebase-hiker-uid',
        firstName: 'Juan',
        middleName: 'Santos',
        lastName: 'Dela Cruz',
        suffix: 'Jr.',
        fullName: 'Juan Santos Dela Cruz Jr.',
        birthDate: '1998-05-20',
        termsAcceptedAt: expect.any(Date),
        termsVersion: CURRENT_TERMS_VERSION,
      },
    });
    expect(response.body).toMatchObject({
      email: 'hiker@example.com',
      firebaseUid: 'firebase-hiker-uid',
      role: 'HIKER',
    });
  });

  it('rejects a request without a bearer token', async () => {
    const response = await request(app)
      .post('/users')
      .send({ firstName: 'Trail', lastName: 'Hiker' });

    expect(response.status).toBe(401);
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it('rejects an invalid bearer token', async () => {
    verifyIdToken.mockRejectedValue(new Error('Invalid token'));

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer invalid-token')
      .send({ firstName: 'Trail', lastName: 'Hiker' });

    expect(response.status).toBe(401);
  });

  it('rejects a token without an email claim', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'firebase-hiker-uid' } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({ firstName: 'Trail', lastName: 'Hiker' });

    expect(response.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it.each([
    ['first name is missing', { lastName: 'Dela Cruz' }, 'firstName is required'],
    ['first name is blank', { firstName: '   ', lastName: 'Dela Cruz' }, 'firstName is required'],
    ['last name is missing', { firstName: 'Juan' }, 'lastName is required'],
    ['only fullName is sent', { fullName: 'Juan Dela Cruz' }, 'firstName is required'],
    ['middle name is not text', { firstName: 'Juan', lastName: 'Dela Cruz', middleName: 5 }, 'middleName must be a string'],
    ['first name is too long', { firstName: 'J'.repeat(51), lastName: 'Dela Cruz' }, 'firstName must be at most 50'],
    ['suffix is too long', { firstName: 'Juan', lastName: 'Dela Cruz', suffix: 'S'.repeat(11) }, 'suffix must be at most 10'],
  ])('rejects a profile when the %s', async (_label, name, message) => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({ ...name, birthDate: '1998-05-20', acceptedTermsVersion: CURRENT_TERMS_VERSION });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain(message);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('saves a blank middle name and suffix as null', async () => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    createUser.mockResolvedValue({ id: 'user-id', role: 'HIKER' } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({
        firstName: 'Maria Clara',
        middleName: '  ',
        lastName: 'Reyes',
        suffix: '',
        birthDate: '1998-05-20',
        acceptedTermsVersion: CURRENT_TERMS_VERSION,
      });

    expect(response.status).toBe(201);
    expect(createUser).toHaveBeenCalledWith({
      data: expect.objectContaining({
        firstName: 'Maria Clara',
        middleName: null,
        lastName: 'Reyes',
        suffix: null,
        fullName: 'Maria Clara Reyes',
      }),
    });
  });

  it.each([
    ['missing', undefined],
    ['not a real date', '2001-02-29'],
    ['in the future', '2999-01-01'],
    ['under 18', `${new Date().getUTCFullYear() - 17}-01-01`],
  ])('rejects a profile whose birthdate is %s', async (_label, birthDate) => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({ firstName: 'Trail', lastName: 'Hiker', birthDate, acceptedTermsVersion: CURRENT_TERMS_VERSION });

    expect(response.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', undefined],
    ['outdated', '2000-01-01'],
  ])('rejects a profile whose terms acceptance is %s', async (_label, acceptedTermsVersion) => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({ firstName: 'Trail', lastName: 'Hiker', birthDate: '1998-05-20', acceptedTermsVersion });

    expect(response.status).toBe(400);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('returns a conflict for a duplicate profile', async () => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    createUser.mockRejectedValue({ code: 'P2002' } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({
        firstName: 'Trail',
        lastName: 'Hiker',
        birthDate: '1998-05-20',
        acceptedTermsVersion: CURRENT_TERMS_VERSION,
      });

    expect(response.status).toBe(409);
  });

  it('deletes the email verification once the profile is created', async () => {
    verifyIdToken.mockResolvedValue({
      email: 'Hiker@Example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    createUser.mockResolvedValue({ id: 'user-id', role: 'HIKER' } as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({ firstName: 'Trail', lastName: 'Hiker', birthDate: '1998-05-20', acceptedTermsVersion: CURRENT_TERMS_VERSION });

    expect(response.status).toBe(201);
    expect(findVerification).toHaveBeenCalledWith({ where: { email: 'hiker@example.com' } });
    expect(deleteVerification).toHaveBeenCalledWith({ where: { email: 'hiker@example.com' } });
  });

  it.each([
    ['was never requested', null],
    ['was not confirmed with the code', { email: 'hiker@example.com', verifiedAt: null }],
    [
      'was confirmed too long ago',
      { email: 'hiker@example.com', verifiedAt: new Date(Date.now() - 31 * 60 * 1000) },
    ],
  ])('refuses to create a profile when the email verification %s', async (_label, verification) => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    findVerification.mockResolvedValue(verification as never);

    const response = await request(app)
      .post('/users')
      .set('Authorization', 'Bearer valid-token')
      .send({ firstName: 'Trail', lastName: 'Hiker', birthDate: '1998-05-20', acceptedTermsVersion: CURRENT_TERMS_VERSION });

    expect(response.status).toBe(403);
    expect(response.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(createUser).not.toHaveBeenCalled();
  });
});

describe('GET /users/me', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns the profile belonging to the authenticated Firebase user', async () => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    findUniqueUser.mockResolvedValue({
      email: 'hiker@example.com',
      fullName: 'Trail Hiker',
      firstName: 'Trail',
      middleName: null,
      lastName: 'Hiker',
      suffix: null,
      age: 28,
      id: 'user-id',
      role: 'HIKER',
    } as never);

    const response = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', 'Bearer valid-token')
      .send({
        firebaseUid: 'attacker-uid',
        role: 'COORDINATOR',
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      email: 'hiker@example.com',
      fullName: 'Trail Hiker',
      firstName: 'Trail',
      middleName: null,
      lastName: 'Hiker',
      suffix: null,
      age: 28,
      id: 'user-id',
      role: 'HIKER',
    });
    expect(findUniqueUser).toHaveBeenCalledWith({
      where: { firebaseUid: 'firebase-hiker-uid' },
      select: {
        id: true,
        fullName: true,
        firstName: true,
        middleName: true,
        lastName: true,
        suffix: true,
        email: true,
        birthDate: true,
        age: true,
        role: true,
        deactivatedAt: true,
      },
    });
  });

  it('refuses a deactivated account', async () => {
    verifyIdToken.mockResolvedValue({ uid: 'firebase-guide-uid' } as never);
    findUniqueUser.mockResolvedValue({ id: 'guide-user', role: 'GUIDE', deactivatedAt: new Date() } as never);

    const response = await request(app).get('/users/me').set('Authorization', 'Bearer token');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_DEACTIVATED');
  });

  it('rejects a request without a bearer token', async () => {
    const response = await request(app).get('/users/me');

    expect(response.status).toBe(401);
    expect(findUniqueUser).not.toHaveBeenCalled();
  });

  it('rejects an invalid bearer token', async () => {
    verifyIdToken.mockRejectedValue(new Error('Invalid token'));

    const response = await request(app)
      .get('/users/me')
      .set('Authorization', 'Bearer invalid-token');

    expect(response.status).toBe(401);
    expect(findUniqueUser).not.toHaveBeenCalled();
  });

  it('returns not found when the authenticated user has no profile', async () => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    findUniqueUser.mockResolvedValue(null);

    const response = await request(app)
      .get('/users/me')
      .set('Authorization', 'Bearer valid-token');

    expect(response.status).toBe(404);
    expect(response.body.error).toEqual({
      code: 'PROFILE_NOT_FOUND',
      message: 'User profile was not found.',
    });
  });

  it('does not expose database errors', async () => {
    verifyIdToken.mockResolvedValue({
      email: 'hiker@example.com',
      uid: 'firebase-hiker-uid',
    } as never);
    findUniqueUser.mockRejectedValue(new Error('secret database details'));

    const response = await request(app)
      .get('/users/me')
      .set('Authorization', 'Bearer valid-token');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Could not retrieve user profile.',
      },
      requestId: expect.any(String),
    });
    expect(JSON.stringify(response.body)).not.toContain('secret database details');
  });
});
