#!/usr/bin/env node

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });

// Mobile-first optimized actor page template
const actorPageTemplate = (actorId) => `"use client"

export const dynamic = "force-dynamic"

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { ArrowLeft, Calendar, Star, Film, Heart, Target, Zap, Eye, Users, SortAsc } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useUser } from '@/components/providers/SessionProvider'
import { HomeLayout } from '@/components/layout/HomeLayout'
import { SignedInLayout } from '@/components/layout/SignedInLayout'
import { ActorRatingSection } from '@/components/rating/ActorRatingSection'
import { resolveCharacterDisplay } from '@/lib/character'
import { Rating } from '@/types'

interface Actor {
  id: string
  name: string
  bio?: string
  imageUrl?: string
  birthDate?: string
  nationality?: string
  knownFor?: string
  performances: Performance[]
}

interface Performance {
  id: string
  roleName?: string | null
  character?: string | null
  actor: {
    id: string
    name: string
    imageUrl?: string
  }
  movie: {
    id: string
    title: string
    year: number
    director?: string
  }
  emotionalRangeDepth: number
  characterBelievability: number
  technicalSkill: number
  screenPresence: number
  chemistryInteraction: number
  comment?: string | null
  user: {
    name: string
    email: string
  }
  createdAt: string
  updatedAt: string
}

type SortOption = 'year-desc' | 'year-asc' | 'score-desc' | 'score-asc' | 'title-asc'

export default function ActorDetailPage() {
  const router = useRouter()
  const user = useUser()
  const actorId = "${actorId}"

  const [actor, setActor] = useState<Actor | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [userRatings, setUserRatings] = useState<Array<{ id: string; movieId: string }>>([])
  const [sortBy, setSortBy] = useState<SortOption>('year-desc')
  const [mounted, setMounted] = useState(false)

  // Calculate average ratings
  const averageRating = useMemo(() => {
    if (!actor?.performances?.length) return 0
    const total = actor.performances.reduce((sum, perf) => {
      return sum + (perf.emotionalRangeDepth + perf.characterBelievability + perf.technicalSkill + perf.screenPresence + perf.chemistryInteraction) / 5
    }, 0)
    return total / actor.performances.length
  }, [actor])

  const emotionalRange = useMemo(() => {
    if (!actor?.performances?.length) return 0
    const total = actor.performances.reduce((sum, perf) => sum + perf.emotionalRangeDepth, 0)
    return total / actor.performances.length
  }, [actor])

  const characterBelievability = useMemo(() => {
    if (!actor?.performances?.length) return 0
    const total = actor.performances.reduce((sum, perf) => sum + perf.characterBelievability, 0)
    return total / actor.performances.length
  }, [actor])

  const technicalSkill = useMemo(() => {
    if (!actor?.performances?.length) return 0
    const total = actor.performances.reduce((sum, perf) => sum + perf.technicalSkill, 0)
    return total / actor.performances.length
  }, [actor])

  const screenPresence = useMemo(() => {
    if (!actor?.performances?.length) return 0
    const total = actor.performances.reduce((sum, perf) => sum + perf.screenPresence, 0)
    return total / actor.performances.length
  }, [actor])

  const chemistryInteraction = useMemo(() => {
    if (!actor?.performances?.length) return 0
    const total = actor.performances.reduce((sum, perf) => sum + perf.chemistryInteraction, 0)
    return total / actor.performances.length
  }, [actor])

  // Sort performances
  const sortedPerformances = useMemo(() => {
    if (!actor?.performances) return []
    
    const sorted = [...actor.performances].sort((a, b) => {
      switch (sortBy) {
        case 'year-desc':
          return b.movie.year - a.movie.year
        case 'year-asc':
          return a.movie.year - b.movie.year
        case 'score-desc':
          const avgA = (a.emotionalRangeDepth + a.characterBelievability + a.technicalSkill + a.screenPresence + a.chemistryInteraction) / 5
          const avgB = (b.emotionalRangeDepth + b.characterBelievability + b.technicalSkill + b.screenPresence + b.chemistryInteraction) / 5
          return avgB - avgA
        case 'score-asc':
          const avgA2 = (a.emotionalRangeDepth + a.characterBelievability + a.technicalSkill + a.screenPresence + a.chemistryInteraction) / 5
          const avgB2 = (b.emotionalRangeDepth + b.characterBelievability + b.technicalSkill + b.screenPresence + b.chemistryInteraction) / 5
          return avgA2 - avgB2
        case 'title-asc':
          return a.movie.title.localeCompare(b.movie.title)
        default:
          return b.movie.year - a.movie.year
      }
    })
    
    return sorted
  }, [actor?.performances, sortBy])

  useEffect(() => {
    setMounted(true)
    const fetchActorData = async () => {
      if (!actorId) {
        setError("No actor ID provided.")
        setLoading(false)
        return
      }

      try {
        const response = await fetch(\`/api/actors/\${actorId}\`)
        if (!response.ok) {
          throw new Error(\`Failed to fetch actor data: \${response.statusText}\`)
        }
        const data = await response.json()
        setActor(data)

        if (user?.id) {
          const userRatingsResponse = await fetch(\`/api/actors/\${actorId}/user-rating?userId=\${user.id}\`)
          if (userRatingsResponse.ok) {
            const userRatingsData = await userRatingsResponse.json()
            setUserRatings(userRatingsData)
          } else {
            console.error("Failed to fetch user ratings:", userRatingsResponse.statusText)
          }
        }
      } catch (err: any) {
        console.error("Error fetching actor data:", err)
        setError(err.message || "Failed to load actor.")
      } finally {
        setLoading(false)
      }
    }

    fetchActorData()
  }, [actorId, user?.id])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-white text-base">Loading actor data...</p>
        </div>
      </div>
    )
  }

  if (error || !actor) {
    const ErrorContent = () => (
      <div className="flex items-center justify-center min-h-screen bg-background px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">Invalid Actor</h1>
          <p className="text-gray-400 mb-8 text-sm">
            {error || "The actor you're looking for doesn't exist or has been removed."}
          </p>
          <Button asChild variant="premium">
            <Link href="/">
              Back to Home
            </Link>
          </Button>
        </div>
      </div>
    )

    return user ? (
      <SignedInLayout>
        <ErrorContent />
      </SignedInLayout>
    ) : (
      <HomeLayout>
        <ErrorContent />
      </HomeLayout>
    )
  }

  const actorContent = (
    <div className="min-h-screen" suppressHydrationWarning>
      {/* Simple Back Button - No awkward bar */}
      <div className="px-4 pt-4 pb-2">
        <Button asChild variant="ghost" size="sm" className="text-gray-300 hover:text-white hover:bg-white/10 transition-all duration-200 -ml-2">
          <Link href={user ? "/search" : "/"} className="flex items-center gap-2">
            <ArrowLeft className="w-4 h-4" />
            <span className="text-sm">{user ? "Back to Search" : "Back to Home"}</span>
          </Link>
        </Button>
      </div>

      {/* Mobile-First Actor Header */}
      <div className="px-4 py-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          {/* Actor Name - Much bigger and prominent */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl xl:text-7xl font-bold text-white mb-8 leading-tight tracking-tight">
            {actor.name}
          </h1>

          {/* Career Rating - Mobile first */}
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-yellow-500/20 to-amber-500/20 border border-yellow-500/30 rounded-xl backdrop-blur-sm mb-6">
            <Star className="w-5 h-5 text-yellow-400 fill-current" />
            <div className="text-left">
              <div className="text-xl font-bold text-yellow-400">
                {averageRating.toFixed(1)}/100
              </div>
              <div className="text-xs text-yellow-300 font-medium">
                Career Average
              </div>
            </div>
          </div>

          {/* Career Stats - Symmetrical Mobile-First Layout */}
          <div className="mb-8">
            {/* Mobile: 2-2-1 layout, Desktop: 3-2 layout for better symmetry */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-4">
              {/* Top row: 2 cards on mobile, 3 cards on desktop */}
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-secondary border border-border rounded-lg p-3 sm:p-4 hover:border-primary transition-all duration-200"
              >
                <div className="flex items-center justify-center mb-2">
                  <div className="p-1.5 bg-purple-500/20 rounded-md">
                    <Heart className="w-4 h-4 text-purple-300" />
                  </div>
                </div>
                <div className="text-xs sm:text-sm font-medium text-gray-300 mb-1 text-center leading-tight">Emotional Range & Depth</div>
                <div className="text-lg sm:text-xl font-bold text-white text-center">
                  {emotionalRange.toFixed(1)}
                </div>
              </motion.div>
              
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-secondary border border-border rounded-lg p-3 sm:p-4 hover:border-primary transition-all duration-200"
              >
                <div className="flex items-center justify-center mb-2">
                  <div className="p-1.5 bg-purple-500/20 rounded-md">
                    <Target className="w-4 h-4 text-purple-300" />
                  </div>
                </div>
                <div className="text-xs sm:text-sm font-medium text-gray-300 mb-1 text-center leading-tight">Character Believability</div>
                <div className="text-lg sm:text-xl font-bold text-white text-center">
                  {characterBelievability.toFixed(1)}
                </div>
              </motion.div>
            </div>
            
            {/* Middle row: 2 cards on mobile, 2 cards on desktop */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-3 sm:mb-4">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="bg-secondary border border-border rounded-lg p-3 sm:p-4 hover:border-primary transition-all duration-200"
              >
                <div className="flex items-center justify-center mb-2">
                  <div className="p-1.5 bg-purple-500/20 rounded-md">
                    <Zap className="w-4 h-4 text-purple-300" />
                  </div>
                </div>
                <div className="text-xs sm:text-sm font-medium text-gray-300 mb-1 text-center leading-tight">Technical Skill</div>
                <div className="text-lg sm:text-xl font-bold text-white text-center">
                  {technicalSkill.toFixed(1)}
                </div>
              </motion.div>
              
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="bg-secondary border border-border rounded-lg p-3 sm:p-4 hover:border-primary transition-all duration-200"
              >
                <div className="flex items-center justify-center mb-2">
                  <div className="p-1.5 bg-purple-500/20 rounded-md">
                    <Eye className="w-4 h-4 text-purple-300" />
                  </div>
                </div>
                <div className="text-xs sm:text-sm font-medium text-gray-300 mb-1 text-center leading-tight">Screen Presence</div>
                <div className="text-lg sm:text-xl font-bold text-white text-center">
                  {screenPresence.toFixed(1)}
                </div>
              </motion.div>
            </div>
            
            {/* Bottom row: 1 card centered on mobile, 2 cards on desktop */}
            <div className="flex justify-center sm:grid sm:grid-cols-2 sm:gap-4">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="bg-secondary border border-border rounded-lg p-3 sm:p-4 hover:border-primary transition-all duration-200 w-full max-w-[200px] sm:max-w-none"
              >
                <div className="flex items-center justify-center mb-2">
                  <div className="p-1.5 bg-purple-500/20 rounded-md">
                    <Users className="w-4 h-4 text-purple-300" />
                  </div>
                </div>
                <div className="text-xs sm:text-sm font-medium text-gray-300 mb-1 text-center leading-tight">Chemistry & Interaction</div>
                <div className="text-lg sm:text-xl font-bold text-white text-center">
                  {chemistryInteraction.toFixed(1)}
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Performances Section */}
      <div className="px-4 pb-16">
        {/* Sort Controls - Mobile optimized */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-white">
                Filmography
              </h2>
              <span className="text-xs text-gray-400 bg-secondary border border-border px-2 py-1 rounded-full whitespace-nowrap">
                {sortedPerformances.length} performances
              </span>
            </div>
            <div className="relative w-full sm:w-auto">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full sm:w-auto bg-secondary text-white text-sm rounded-lg px-3 py-2 border border-border focus:border-primary focus:outline-none appearance-none pr-8"
              >
                <option value="year-desc">Newest First</option>
                <option value="year-asc">Oldest First</option>
                <option value="score-desc">Highest Rated</option>
                <option value="score-asc">Lowest Rated</option>
                <option value="title-asc">A-Z</option>
              </select>
              <SortAsc className="w-4 h-4 text-gray-400 absolute right-2 top-1/2 transform -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {sortedPerformances.length === 0 ? (
          <div className="text-center py-16 bg-secondary rounded-2xl border border-border">
            <Film className="w-12 h-12 text-gray-500 mx-auto mb-4" />
            <p className="text-gray-300 text-base mb-6">
              No performances found for this actor.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedPerformances.map((performance, index) => {
              const hasUserRating = userRatings.some(rating => rating.movieId === performance.movie.id)
              const performanceAverage = (performance.emotionalRangeDepth + performance.characterBelievability + performance.technicalSkill + performance.screenPresence + performance.chemistryInteraction) / 5

              return (
                <motion.div
                  key={\`performance-\${performance.id}\`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-secondary rounded-2xl border border-border p-4 hover:border-primary transition-all duration-300"
                >
                  {/* Mobile-first layout with bigger text */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Title and Year - Bigger text */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-3">
                        <h3 className="font-bold text-white text-lg sm:text-xl leading-tight">
                          {performance.movie.title}
                        </h3>
                        <span className="text-sm text-white/80 bg-white/10 px-3 py-1 rounded-full flex items-center gap-1 w-fit font-medium">
                          <Calendar className="w-3 h-3" />
                          {performance.movie.year}
                        </span>
                      </div>

                      {/* Character - Fixed display with proper wrapping */}
                      <div className="mb-2">
                        <span className="inline-block text-sm font-medium text-purple-300 bg-purple-500/15 border border-purple-500/30 px-3 py-1.5 rounded-full break-words max-w-full">
                          Character: {resolveCharacterDisplay(performance)}
                        </span>
                      </div>
                    </div>

                    {/* Score and Button - Mobile optimized */}
                    <div className="flex flex-col items-end gap-3 flex-shrink-0">
                      <div className="text-right">
                        <div className="text-2xl font-bold text-yellow-400">
                          {performanceAverage.toFixed(1)}
                        </div>
                        <div className="text-sm text-gray-300">Score</div>
                      </div>

                      <Button
                        asChild
                        variant={hasUserRating ? "outline" : "premium"}
                        size="sm"
                        className={hasUserRating 
                          ? "text-sm px-4 py-2 font-medium min-w-[80px] h-9 border-[#FFD700]/30 text-[#FFD700] hover:bg-[#FFD700]/10 hover:border-[#FFD700]/50" 
                          : "text-sm px-4 py-2 font-medium min-w-[80px] h-9"
                        }
                      >
                        <Link href={\`/rate?actor=\${actorId}&movie=\${performance.movie.id}\`} className="flex items-center justify-center gap-1.5">
                          <Star className="w-4 h-4" />
                          {hasUserRating ? "Edit" : "Rate"}
                        </Link>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}

        {/* Your Ratings Section */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="mt-12"
        >
          <ActorRatingSection actorId={actorId} />
        </motion.div>
      </div>
    </div>
  )

  return user ? (
    <SignedInLayout>
      {actorContent}
    </SignedInLayout>
  ) : (
    <HomeLayout>
      {actorContent}
    </HomeLayout>
  )
}
`

const prisma = new PrismaClient();

async function main() {
  console.log('🎬 Generating 300 mobile-optimized actor pages...');

  const actors = await prisma.actor.findMany({
    select: { 
      id: true, 
      name: true,
      performances: {
        select: { id: true }
      }
    }
  });

  console.log(`\\n📊 Found ${actors.length} actors to process\\n`);

  const actorsDir = path.join(__dirname, '..', 'src', 'app', 'actors');

  // Create actors directory if it doesn't exist
  if (!fs.existsSync(actorsDir)) {
    fs.mkdirSync(actorsDir, { recursive: true });
  }

  let generatedCount = 0;

  for (const actor of actors) {
    try {
      const actorPageDir = path.join(actorsDir, actor.id);
      
      // Create actor directory
      if (!fs.existsSync(actorPageDir)) {
        fs.mkdirSync(actorPageDir, { recursive: true });
      }

      // Generate page.tsx
      const pageContent = actorPageTemplate(actor.id);
      const pagePath = path.join(actorPageDir, 'page.tsx');
      
      fs.writeFileSync(pagePath, pageContent);
      
      console.log(`✅ Generated page for: ${actor.name} (${actor.performances.length} performances)`);
      generatedCount++;
    } catch (error) {
      console.error(`❌ Failed to generate page for ${actor.name}:`, error);
    }
  }

  console.log(`\\n🎉 Successfully generated ${generatedCount} mobile-optimized actor pages!`);
  console.log(`📁 Pages created in: ${actorsDir}`);
  console.log(`\\n✅ Script completed successfully!`);
}

main()
  .catch(e => {
    console.error('❌ Script failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });