/** Client-safe type for the public “Just rated” strip (no Prisma). */
export type RecentRatingFeedItem = {
  id: string
  weightedScore: number
  createdAt: string
  actorName: string
  movieTitle: string
  movieYear: number
  posterUrl: string | null
  actorImageUrl: string | null
  rateHref: string
}
