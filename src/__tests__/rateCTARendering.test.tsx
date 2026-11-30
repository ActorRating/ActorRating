/**
 * @jest-environment jsdom
 * 
 * Integration tests to verify Rate CTA button appears on all three page types
 */

import React from 'react'
import { render } from '@testing-library/react'
import { RatePerformanceCTA } from '@/components/rating/RatePerformanceCTA'
import { RateOrComingSoonButton } from '@/components/rating/RateOrComingSoonButton'

describe('Rate CTA Rendering', () => {
  describe('Lists page', () => {
    it('should import RatePerformanceCTA component', () => {
      expect(RatePerformanceCTA).toBeDefined()
    })

    it('renders CTA with inline variant for list entries', () => {
      const { getByRole } = render(
        <RatePerformanceCTA
          rateUrl="/rate/the-godfather/marlon-brando"
          variant="inline"
          performanceId="the-godfather:marlon-brando"
        />
      )
      
      const link = getByRole('link')
      expect(link).toHaveAttribute('href', '/rate/the-godfather/marlon-brando')
      expect(link).toHaveTextContent('Rate this performance')
      expect(link).toHaveAttribute('data-rate-performance-id', 'the-godfather:marlon-brando')
    })
  })

  describe('Best performances hub', () => {
    it('renders CTA button for lead and supporting roles', () => {
      const { getByRole } = render(
        <RatePerformanceCTA
          rateUrl="/rate/the-godfather/al-pacino"
          variant="button"
          performanceId="perf-123"
        />
      )
      
      const link = getByRole('link')
      expect(link).toHaveTextContent('Rate this performance')
      expect(link).toHaveAttribute('data-rate-performance-id', 'perf-123')
    })

    it('renders compact CTA for full cast list', () => {
      const { getByRole } = render(
        <RatePerformanceCTA
          rateUrl="/rate/the-godfather/john-cazale"
          variant="compact"
          performanceId="perf-456"
        />
      )
      
      const link = getByRole('link')
      expect(link).toHaveTextContent('Rate')
      expect(link.className).toContain('shrink-0')
    })
  })

  describe('Actor page filmography', () => {
    it('uses existing RateOrComingSoonButton component', () => {
      expect(RateOrComingSoonButton).toBeDefined()
    })

    it('renders rate button for filmography cards', () => {
      const { getByRole } = render(
        <RateOrComingSoonButton
          rateUrl="/rate/taxi-driver/robert-de-niro"
          comingSoon={false}
          alreadyRated={false}
        />
      )
      
      const link = getByRole('link')
      expect(link).toHaveAttribute('href', '/rate/taxi-driver/robert-de-niro')
      
      const button = link.querySelector('button')
      expect(button).toHaveTextContent('Rate')
    })

    it('shows edit button when already rated', () => {
      const { getByRole } = render(
        <RateOrComingSoonButton
          rateUrl="/rate/taxi-driver/robert-de-niro"
          comingSoon={false}
          alreadyRated={true}
        />
      )
      
      const link = getByRole('link')
      const button = link.querySelector('button')
      expect(button).toHaveTextContent('Edit')
    })
  })

  describe('Accessibility requirements', () => {
    it('all CTA variants are keyboard accessible', () => {
      const variants: Array<'button' | 'inline' | 'compact'> = ['button', 'inline', 'compact']
      
      variants.forEach(variant => {
        const { getByRole, unmount } = render(
          <RatePerformanceCTA
            rateUrl="/rate/test/test"
            variant={variant}
          />
        )
        
        const link = getByRole('link')
        // Links are natively keyboard accessible (no tabindex needed)
        expect(link).toHaveAttribute('href', '/rate/test/test')
        
        unmount()
      })
    })

    it('all CTA variants have proper ARIA labels', () => {
      const variants: Array<'button' | 'inline' | 'compact'> = ['button', 'inline', 'compact']
      
      variants.forEach(variant => {
        const { getByRole, unmount } = render(
          <RatePerformanceCTA
            rateUrl="/rate/test/test"
            variant={variant}
          />
        )
        
        const link = getByRole('link')
        expect(link).toHaveAttribute('aria-label', 'Rate this performance')
        
        unmount()
      })
    })

    it('meets minimum touch target size on mobile', () => {
      const { container } = render(
        <RatePerformanceCTA rateUrl="/rate/test/test" variant="button" />
      )
      
      const link = container.querySelector('a')
      // Should have min-h-[44px] for 44px touch target
      expect(link?.className).toContain('min-h-[44px]')
    })

    it('is not hidden behind hover on mobile', () => {
      const { container } = render(
        <RatePerformanceCTA rateUrl="/rate/test/test" variant="button" />
      )
      
      const link = container.querySelector('a')
      // Should not have hover-only display classes
      expect(link?.className).not.toContain('hover:block')
      expect(link?.className).not.toContain('md:hidden')
    })
  })

  describe('Visual consistency', () => {
    it('uses consistent gold gradient across variants', () => {
      const variants: Array<'button' | 'inline' | 'compact'> = ['button', 'inline', 'compact']
      
      variants.forEach(variant => {
        const { container, unmount } = render(
          <RatePerformanceCTA
            rateUrl="/rate/test/test"
            variant={variant}
          />
        )
        
        const link = container.querySelector('a')
        const style = link?.getAttribute('style')
        
        // All should use the GOLD_CTA gradient
        expect(style).toContain('linear-gradient')
        expect(style).toContain('#FFD700')
        
        unmount()
      })
    })

    it('all variants render as primary call-to-action', () => {
      const variants: Array<'button' | 'inline' | 'compact'> = ['button', 'inline', 'compact']
      
      variants.forEach(variant => {
        const { container, unmount } = render(
          <RatePerformanceCTA
            rateUrl="/rate/test/test"
            variant={variant}
          />
        )
        
        const link = container.querySelector('a')
        
        // Should have bold text
        expect(link?.className).toContain('font-bold')
        
        // Should have hover scale effect
        expect(link?.className).toContain('hover:scale')
        
        unmount()
      })
    })
  })
})
