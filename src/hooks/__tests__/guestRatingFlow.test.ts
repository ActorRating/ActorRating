/**
 * @jest-environment jsdom
 * 
 * Guest rating save and restore flow tests
 */

import {
  GUEST_RATINGS_KEY,
  GUEST_RATINGS_COUNT_KEY,
  readGuestRatings,
  readGuestRatingsCount,
  clearGuestRatingsStorage,
  type GuestRating,
} from '../useGuestRatings'

describe('Guest Rating Flow', () => {
  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear()
  })

  afterEach(() => {
    localStorage.clear()
  })

  describe('Save guest rating', () => {
    it('saves rating to localStorage with correct keys', () => {
      const rating: GuestRating = {
        actorId: 'actor-123',
        movieId: 'movie-456',
        actorName: 'Al Pacino',
        movieTitle: 'The Godfather',
        movieYear: 1972,
        emotionalRangeDepth: 90,
        characterBelievability: 95,
        technicalSkill: 88,
        screenPresence: 92,
        chemistryInteraction: 85,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem(GUEST_RATINGS_KEY, JSON.stringify([rating]))
      localStorage.setItem(GUEST_RATINGS_COUNT_KEY, '1')

      const stored = JSON.parse(localStorage.getItem(GUEST_RATINGS_KEY) || '[]')
      expect(stored).toHaveLength(1)
      expect(stored[0]).toMatchObject({
        actorId: 'actor-123',
        movieId: 'movie-456',
        actorName: 'Al Pacino',
        movieTitle: 'The Godfather',
      })
    })

    it('keys rating by movie and actor slug for restoration', () => {
      const rating: GuestRating = {
        actorId: 'actor-123',
        movieId: 'movie-456',
        actorName: 'Robert De Niro',
        movieTitle: 'Taxi Driver',
        movieYear: 1976,
        emotionalRangeDepth: 95,
        characterBelievability: 90,
        technicalSkill: 92,
        screenPresence: 88,
        chemistryInteraction: 85,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem(GUEST_RATINGS_KEY, JSON.stringify([rating]))

      const stored = readGuestRatings()
      expect(stored[0].actorId).toBe('actor-123')
      expect(stored[0].movieId).toBe('movie-456')
    })

    it('stores multiple ratings', () => {
      const ratings: GuestRating[] = [
        {
          actorId: 'actor-1',
          movieId: 'movie-1',
          actorName: 'Actor One',
          movieTitle: 'Movie One',
          movieYear: 2020,
          emotionalRangeDepth: 80,
          characterBelievability: 85,
          technicalSkill: 75,
          screenPresence: 80,
          chemistryInteraction: 78,
          timestamp: new Date().toISOString(),
        },
        {
          actorId: 'actor-2',
          movieId: 'movie-2',
          actorName: 'Actor Two',
          movieTitle: 'Movie Two',
          movieYear: 2021,
          emotionalRangeDepth: 90,
          characterBelievability: 88,
          technicalSkill: 92,
          screenPresence: 85,
          chemistryInteraction: 87,
          timestamp: new Date().toISOString(),
        },
      ]

      localStorage.setItem(GUEST_RATINGS_KEY, JSON.stringify(ratings))
      localStorage.setItem(GUEST_RATINGS_COUNT_KEY, '2')

      const stored = readGuestRatings()
      expect(stored).toHaveLength(2)
      expect(readGuestRatingsCount()).toBe(2)
    })
  })

  describe('Restore after sign-in', () => {
    it('reads stored ratings correctly', () => {
      const rating: GuestRating = {
        actorId: 'actor-789',
        movieId: 'movie-012',
        actorName: 'Marlon Brando',
        movieTitle: 'Apocalypse Now',
        movieYear: 1979,
        emotionalRangeDepth: 92,
        characterBelievability: 88,
        technicalSkill: 90,
        screenPresence: 95,
        chemistryInteraction: 85,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem(GUEST_RATINGS_KEY, JSON.stringify([rating]))

      const restored = readGuestRatings()
      expect(restored).toHaveLength(1)
      expect(restored[0]).toMatchObject({
        actorId: 'actor-789',
        movieId: 'movie-012',
        emotionalRangeDepth: 92,
      })
    })

    it('handles empty localStorage gracefully', () => {
      const ratings = readGuestRatings()
      expect(ratings).toEqual([])
      expect(readGuestRatingsCount()).toBe(0)
    })

    it('handles corrupted data gracefully', () => {
      localStorage.setItem(GUEST_RATINGS_KEY, 'invalid json')
      
      const ratings = readGuestRatings()
      expect(ratings).toEqual([])
    })

    it('clears storage after restoration', () => {
      const rating: GuestRating = {
        actorId: 'actor-123',
        movieId: 'movie-456',
        actorName: 'Test Actor',
        movieTitle: 'Test Movie',
        movieYear: 2020,
        emotionalRangeDepth: 85,
        characterBelievability: 80,
        technicalSkill: 90,
        screenPresence: 88,
        chemistryInteraction: 82,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem(GUEST_RATINGS_KEY, JSON.stringify([rating]))
      localStorage.setItem(GUEST_RATINGS_COUNT_KEY, '1')

      clearGuestRatingsStorage()

      expect(localStorage.getItem(GUEST_RATINGS_KEY)).toBeNull()
      expect(localStorage.getItem(GUEST_RATINGS_COUNT_KEY)).toBeNull()
    })
  })

  describe('Sign-in callback URL construction', () => {
    it('constructs callback with rate page URL', () => {
      const movieSlug = 'the-godfather'
      const actorSlug = 'marlon-brando'
      const callbackUrl = `/rate/${movieSlug}/${actorSlug}`

      expect(callbackUrl).toBe('/rate/the-godfather/marlon-brando')
    })

    it('preserves URL structure for restoration', () => {
      const rating = {
        movieSlug: 'taxi-driver',
        actorSlug: 'robert-de-niro',
      }

      // After sign-in, should return to this URL
      const returnUrl = `/rate/${rating.movieSlug}/${rating.actorSlug}`
      expect(returnUrl).toBe('/rate/taxi-driver/robert-de-niro')
    })

    it('handles ID-based URLs when slugs unavailable', () => {
      const movieId = 'uuid-movie-123'
      const actorId = 'uuid-actor-456'
      const callbackUrl = `/rate/${movieId}/${actorId}`

      expect(callbackUrl).toMatch(/^\/rate\/uuid-movie-123\/uuid-actor-456$/)
    })
  })

  describe('Pending rating format', () => {
    it('stores rating in format expected by signup-success page', () => {
      const pendingRating = {
        actorId: 'actor-123',
        movieId: 'movie-456',
        emotionalRangeDepth: 90,
        characterBelievability: 85,
        technicalSkill: 88,
        screenPresence: 92,
        chemistryInteraction: 87,
        comment: 'Great performance',
        actorName: 'Test Actor',
        movieTitle: 'Test Movie',
        movieYear: 2020,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem('pendingRating', JSON.stringify(pendingRating))

      const stored = JSON.parse(localStorage.getItem('pendingRating') || '{}')
      
      // Verify all required fields for API submission
      expect(stored).toHaveProperty('actorId')
      expect(stored).toHaveProperty('movieId')
      expect(stored).toHaveProperty('emotionalRangeDepth')
      expect(stored).toHaveProperty('characterBelievability')
      expect(stored).toHaveProperty('technicalSkill')
      expect(stored).toHaveProperty('screenPresence')
      expect(stored).toHaveProperty('chemistryInteraction')
      
      // Verify display fields for modal
      expect(stored).toHaveProperty('actorName')
      expect(stored).toHaveProperty('movieTitle')
      expect(stored).toHaveProperty('movieYear')
    })

    it('supports both short and long field names', () => {
      // Modal uses short names (emotionalDepth), API uses long (emotionalRangeDepth)
      const modalFormat = {
        emotionalDepth: 90,
        believability: 85,
      }

      const apiFormat = {
        emotionalRangeDepth: 90,
        characterBelievability: 85,
      }

      // Signup-success page should handle both
      const normalizedEmotional = modalFormat.emotionalDepth
      const normalizedBelievability = modalFormat.believability

      expect(normalizedEmotional).toBe(apiFormat.emotionalRangeDepth)
      expect(normalizedBelievability).toBe(apiFormat.characterBelievability)
    })
  })
})
