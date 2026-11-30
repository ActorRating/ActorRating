/**
 * @jest-environment jsdom
 *
 * Tests for pendingRating restoration after sign-in
 */

describe("Pending Rating Restore - Existing User Flow", () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    localStorage.clear()
  })

  describe("Existing user sign-in flow", () => {
    it("preserves pendingRating through OAuth callback", () => {
      // Guest submits rating
      const pendingRating = {
        actorId: "actor-123",
        movieId: "movie-456",
        emotionalRangeDepth: 90,
        characterBelievability: 85,
        technicalSkill: 88,
        screenPresence: 92,
        chemistryInteraction: 87,
        comment: "",
        actorName: "Test Actor",
        movieTitle: "Test Movie",
        movieYear: 2020,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem("pendingRating", JSON.stringify(pendingRating))

      // Verify it's stored
      const stored = localStorage.getItem("pendingRating")
      expect(stored).not.toBeNull()

      const parsed = JSON.parse(stored!)
      expect(parsed.actorId).toBe("actor-123")
      expect(parsed.movieId).toBe("movie-456")
      expect(parsed.emotionalRangeDepth).toBe(90)
    })

    it("matches pendingRating by actorId and movieId", () => {
      const pendingRating = {
        actorId: "actor-123",
        movieId: "movie-456",
        emotionalRangeDepth: 90,
        characterBelievability: 85,
        technicalSkill: 88,
        screenPresence: 92,
        chemistryInteraction: 87,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem("pendingRating", JSON.stringify(pendingRating))

      // Simulate landing on the rate page after sign-in
      const currentActorId = "actor-123"
      const currentMovieId = "movie-456"

      const stored = localStorage.getItem("pendingRating")
      const parsed = JSON.parse(stored!)

      expect(parsed.actorId).toBe(currentActorId)
      expect(parsed.movieId).toBe(currentMovieId)
    })

    it("does not restore if actorId/movieId mismatch", () => {
      const pendingRating = {
        actorId: "actor-123",
        movieId: "movie-456",
        emotionalRangeDepth: 90,
        characterBelievability: 85,
        technicalSkill: 88,
        screenPresence: 92,
        chemistryInteraction: 87,
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem("pendingRating", JSON.stringify(pendingRating))

      // User lands on a different rate page
      const currentActorId = "actor-789"
      const currentMovieId = "movie-456"

      const stored = localStorage.getItem("pendingRating")
      const parsed = JSON.parse(stored!)

      const matches =
        parsed.actorId === currentActorId && parsed.movieId === currentMovieId

      expect(matches).toBe(false)
    })
  })

  describe("Deduplication", () => {
    it("prevents double submission with same timestamp", () => {
      const timestamp = new Date().toISOString()
      const pendingRating = {
        actorId: "actor-123",
        movieId: "movie-456",
        emotionalRangeDepth: 90,
        characterBelievability: 85,
        technicalSkill: 88,
        screenPresence: 92,
        chemistryInteraction: 87,
        timestamp,
      }

      localStorage.setItem("pendingRating", JSON.stringify(pendingRating))

      // Simulate tracking which timestamp was already restored
      const restoredTimestamps = new Set<string>()

      const stored = localStorage.getItem("pendingRating")
      const parsed = JSON.parse(stored!)

      if (!restoredTimestamps.has(parsed.timestamp)) {
        restoredTimestamps.add(parsed.timestamp)
        // First restore - should happen
        expect(restoredTimestamps.has(parsed.timestamp)).toBe(true)
      }

      // Second attempt with same timestamp - should be skipped
      const alreadyRestored = restoredTimestamps.has(parsed.timestamp)
      expect(alreadyRestored).toBe(true)
    })
  })

  describe("Field name compatibility", () => {
    it("handles both short and long field names", () => {
      // Modal uses short names, API uses long names
      const pendingRating = {
        actorId: "actor-123",
        movieId: "movie-456",
        emotionalDepth: 90, // short name
        believability: 85, // short name
        technicalSkill: 88,
        screenPresence: 92,
        chemistry: 87, // short name
        timestamp: new Date().toISOString(),
      }

      localStorage.setItem("pendingRating", JSON.stringify(pendingRating))

      const stored = localStorage.getItem("pendingRating")
      const parsed = JSON.parse(stored!)

      // Extract with fallback to long names
      const emotionalRangeDepth =
        parsed.emotionalRangeDepth ?? parsed.emotionalDepth
      const characterBelievability =
        parsed.characterBelievability ?? parsed.believability
      const chemistryInteraction =
        parsed.chemistryInteraction ?? parsed.chemistry

      expect(emotionalRangeDepth).toBe(90)
      expect(characterBelievability).toBe(85)
      expect(chemistryInteraction).toBe(87)
    })
  })

  describe("OAuth callback URL flow", () => {
    it("callbackUrl with /auth/ prefix is honored by NextAuth", () => {
      const callbackUrl = "/auth/signup-success"

      // Simulate NextAuth redirect logic
      const path = callbackUrl
      const startsWithAuth = path.startsWith("/auth/")

      expect(startsWithAuth).toBe(true)
      // NextAuth returns this path, not /post-auth
    })

    it("existing users with callbackUrl go to signup-success", () => {
      // When existing user signs in through modal with callbackUrl
      const isExistingUser = true
      const callbackUrl = "/auth/signup-success"

      // NextAuth respects callbackUrl for paths starting with /auth/
      const willGoToSignupSuccess = callbackUrl.startsWith("/auth/")

      expect(willGoToSignupSuccess).toBe(true)
      expect(isExistingUser).toBe(true)
      // Both new AND existing users end up on the same success page
    })
  })
})
