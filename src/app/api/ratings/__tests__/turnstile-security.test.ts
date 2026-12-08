/**
 * Security tests for Turnstile verification (bypass token removal)
 */

import { NextRequest } from 'next/server'

// Mock dependencies (hoisted before route import — keep server-only modules mocked)
jest.mock('@/lib/ratings/revalidate-after-rating', () => ({
  revalidatePathsAfterRating: jest.fn().mockResolvedValue(undefined),
}))

jest.mock('@/lib/authUser', () => ({
  getAuthenticatedUserId: jest.fn(),
}))

jest.mock('@/lib/prisma', () => ({
  prisma: {
    rating: {
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    actor: {
      findUnique: jest.fn(),
    },
    movie: {
      findUnique: jest.fn(),
    },
  },
}))

jest.mock('@/lib/rateLimit', () => ({
  checkRatingSubmissionLimits: jest.fn(),
}))

jest.mock('@/lib/turnstile', () => ({
  verifyTurnstileToken: jest.fn(),
}))

jest.mock('@/lib/rating-submission', () => ({
  isHoneypotTripped: jest.fn(),
  upsertUserRating: jest.fn(),
  validateRatingTarget: jest.fn(),
}))

jest.mock('@/lib/tracking/attribution-cookies', () => ({
  ratingUtmFromSignup: jest.fn(),
  readSignupUtmFromCookieStore: jest.fn(),
}))

jest.mock('next/headers', () => ({
  cookies: jest.fn(() => Promise.resolve({
    get: jest.fn(),
  })),
}))

import { POST, PUT } from '../route'
import { getAuthenticatedUserId } from '@/lib/authUser'
import { checkRatingSubmissionLimits } from '@/lib/rateLimit'
import { verifyTurnstileToken } from '@/lib/turnstile'
import { validateRatingTarget, upsertUserRating } from '@/lib/rating-submission'

const mockGetAuthenticatedUserId = getAuthenticatedUserId as jest.MockedFunction<typeof getAuthenticatedUserId>
const mockCheckRatingSubmissionLimits = checkRatingSubmissionLimits as jest.MockedFunction<typeof checkRatingSubmissionLimits>
const mockVerifyTurnstileToken = verifyTurnstileToken as jest.MockedFunction<typeof verifyTurnstileToken>
const mockValidateRatingTarget = validateRatingTarget as jest.MockedFunction<typeof validateRatingTarget>
const mockUpsertUserRating = upsertUserRating as jest.MockedFunction<typeof upsertUserRating>

function createMockRequest(body: any): NextRequest {
  return {
    json: async () => body,
    headers: new Map([
      ['x-forwarded-for', '127.0.0.1'],
    ]),
  } as unknown as NextRequest
}

describe('Rating API - Turnstile Security', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockGetAuthenticatedUserId.mockResolvedValue('test-user-id')
    mockCheckRatingSubmissionLimits.mockResolvedValue({ allowed: true })
    mockValidateRatingTarget.mockResolvedValue({ ok: true })
    mockUpsertUserRating.mockResolvedValue({
      id: 'test-rating-id',
      userId: 'test-user-id',
      actorId: 'actor-1',
      movieId: 'movie-1',
      emotionalRangeDepth: 80,
      characterBelievability: 85,
      technicalSkill: 90,
      screenPresence: 88,
      chemistryInteraction: 82,
      weightedScore: 8.5,
      comment: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any)
  })

  describe('Production mode', () => {
    const originalEnv = process.env.NODE_ENV

    beforeEach(() => {
      process.env.NODE_ENV = 'production'
    })

    afterEach(() => {
      process.env.NODE_ENV = originalEnv
    })

    it('should reject "bypass" token in production', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        turnstileToken: 'bypass',
      })

      mockVerifyTurnstileToken.mockResolvedValue({ success: false, error: 'Invalid token' })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('Verification failed')
      expect(mockVerifyTurnstileToken).toHaveBeenCalledWith('bypass', '127.0.0.1')
    })

    it('should reject "dev_mock_token_submit_rating_123" in production', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        turnstileToken: 'dev_mock_token_submit_rating_123',
      })

      mockVerifyTurnstileToken.mockResolvedValue({ success: false, error: 'Invalid token' })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('Verification failed')
      expect(mockVerifyTurnstileToken).toHaveBeenCalled()
    })

    it('should reject missing turnstileToken in production', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Verification token required')
      expect(mockVerifyTurnstileToken).not.toHaveBeenCalled()
    })

    it('should reject empty turnstileToken in production', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        turnstileToken: '',
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Verification token required')
    })

    it('should accept valid verified Turnstile token in production', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        turnstileToken: 'valid-turnstile-token-123',
      })

      mockVerifyTurnstileToken.mockResolvedValue({ success: true })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(mockVerifyTurnstileToken).toHaveBeenCalledWith('valid-turnstile-token-123', '127.0.0.1')
      expect(mockUpsertUserRating).toHaveBeenCalled()
    })
  })

  describe('Development mode', () => {
    const originalEnv = process.env.NODE_ENV

    beforeEach(() => {
      process.env.NODE_ENV = 'development'
    })

    afterEach(() => {
      process.env.NODE_ENV = originalEnv
    })

    it('should allow dev-turnstile-bypass in development', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        turnstileToken: 'dev-turnstile-bypass',
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(mockVerifyTurnstileToken).not.toHaveBeenCalled()
      expect(mockUpsertUserRating).toHaveBeenCalled()
    })

    it('should still require token or verification in development for non-dev tokens', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        turnstileToken: 'some-other-token',
      })

      mockVerifyTurnstileToken.mockResolvedValue({ success: true })

      const response = await POST(req)
      
      expect(mockVerifyTurnstileToken).toHaveBeenCalledWith('some-other-token', '127.0.0.1')
    })
  })

  describe('PUT endpoint (update)', () => {
    const originalEnv = process.env.NODE_ENV

    beforeEach(() => {
      process.env.NODE_ENV = 'production'
    })

    afterEach(() => {
      process.env.NODE_ENV = originalEnv
    })

    it('should enforce same security rules on PUT', async () => {
      const req = createMockRequest({
        ratingId: 'existing-rating-id',
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        turnstileToken: 'bypass',
      })

      mockVerifyTurnstileToken.mockResolvedValue({ success: false, error: 'Invalid token' })

      const response = await PUT(req)
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('Verification failed')
    })
  })
})
