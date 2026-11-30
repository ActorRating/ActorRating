/**
 * Security tests for reCAPTCHA bypass token removal
 */

import { NextRequest } from 'next/server'
import { POST, PUT } from '../route'

// Mock dependencies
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

jest.mock('@/lib/recaptcha', () => ({
  verifyRecaptchaV3: jest.fn(),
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

import { getAuthenticatedUserId } from '@/lib/authUser'
import { checkRatingSubmissionLimits } from '@/lib/rateLimit'
import { verifyRecaptchaV3 } from '@/lib/recaptcha'
import { validateRatingTarget, upsertUserRating } from '@/lib/rating-submission'

const mockGetAuthenticatedUserId = getAuthenticatedUserId as jest.MockedFunction<typeof getAuthenticatedUserId>
const mockCheckRatingSubmissionLimits = checkRatingSubmissionLimits as jest.MockedFunction<typeof checkRatingSubmissionLimits>
const mockVerifyRecaptchaV3 = verifyRecaptchaV3 as jest.MockedFunction<typeof verifyRecaptchaV3>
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

describe('Rating API - reCAPTCHA Security', () => {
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
        recaptchaToken: 'bypass',
      })

      mockVerifyRecaptchaV3.mockResolvedValue({ success: false, error: 'Invalid token' })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('reCAPTCHA verification failed')
      expect(mockVerifyRecaptchaV3).toHaveBeenCalledWith('bypass', 'submit_rating', 0.5)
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
        recaptchaToken: 'dev_mock_token_submit_rating_123',
      })

      mockVerifyRecaptchaV3.mockResolvedValue({ success: false, error: 'Invalid token' })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('reCAPTCHA verification failed')
      expect(mockVerifyRecaptchaV3).toHaveBeenCalled()
    })

    it('should reject missing recaptchaToken in production', async () => {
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
      expect(data.error).toBe('reCAPTCHA token required')
      expect(mockVerifyRecaptchaV3).not.toHaveBeenCalled()
    })

    it('should reject empty recaptchaToken in production', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        recaptchaToken: '',
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('reCAPTCHA token required')
    })

    it('should accept valid verified token in production', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        recaptchaToken: 'valid-token-123',
      })

      mockVerifyRecaptchaV3.mockResolvedValue({ success: true, score: 0.9, action: 'submit_rating' })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(mockVerifyRecaptchaV3).toHaveBeenCalledWith('valid-token-123', 'submit_rating', 0.5)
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

    it('should allow dev_mock_token_ prefix in development', async () => {
      const req = createMockRequest({
        actorId: 'actor-1',
        movieId: 'movie-1',
        emotionalRangeDepth: 80,
        characterBelievability: 85,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        recaptchaToken: 'dev_mock_token_submit_rating_123',
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(mockVerifyRecaptchaV3).not.toHaveBeenCalled()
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
        recaptchaToken: 'some-other-token',
      })

      mockVerifyRecaptchaV3.mockResolvedValue({ success: true, score: 0.9 })

      const response = await POST(req)
      
      expect(mockVerifyRecaptchaV3).toHaveBeenCalledWith('some-other-token', 'submit_rating', 0.5)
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
        recaptchaToken: 'bypass',
      })

      mockVerifyRecaptchaV3.mockResolvedValue({ success: false, error: 'Invalid token' })

      const response = await PUT(req)
      const data = await response.json()

      expect(response.status).toBe(403)
      expect(data.error).toBe('reCAPTCHA verification failed')
    })
  })
})
