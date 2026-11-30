/**
 * @jest-environment jsdom
 */

import React from 'react'
import { render, screen } from '@testing-library/react'
import { RatePerformanceCTA } from '../RatePerformanceCTA'

describe('RatePerformanceCTA', () => {
  const mockRateUrl = '/rate/the-godfather/marlon-brando'

  describe('Button variant (default)', () => {
    it('renders with default button styling', () => {
      render(<RatePerformanceCTA rateUrl={mockRateUrl} />)
      
      const link = screen.getByRole('link')
      expect(link).toHaveAttribute('href', mockRateUrl)
      expect(link).toHaveAttribute('aria-label', 'Rate this performance')
      expect(link).toHaveTextContent('Rate this performance')
    })

    it('includes performance ID in data attribute when provided', () => {
      render(
        <RatePerformanceCTA
          rateUrl={mockRateUrl}
          performanceId="test-perf-123"
        />
      )
      
      const link = screen.getByRole('link')
      expect(link).toHaveAttribute('data-rate-performance-id', 'test-perf-123')
    })

    it('applies full width by default', () => {
      const { container } = render(<RatePerformanceCTA rateUrl={mockRateUrl} />)
      const link = container.querySelector('a')
      expect(link?.className).toContain('w-full')
    })

    it('respects fullWidth=false', () => {
      const { container } = render(
        <RatePerformanceCTA rateUrl={mockRateUrl} fullWidth={false} />
      )
      const link = container.querySelector('a')
      expect(link?.className).not.toContain('w-full')
    })
  })

  describe('Inline variant', () => {
    it('renders with inline button styling', () => {
      render(<RatePerformanceCTA rateUrl={mockRateUrl} variant="inline" />)
      
      const link = screen.getByRole('link')
      expect(link).toHaveTextContent('Rate this performance')
      expect(link.className).toContain('text-sm')
    })

    it('includes arrow icon', () => {
      const { container } = render(
        <RatePerformanceCTA rateUrl={mockRateUrl} variant="inline" />
      )
      
      // ArrowRight icon should be rendered
      const svg = container.querySelector('svg')
      expect(svg).toBeInTheDocument()
      expect(svg).toHaveAttribute('aria-hidden', 'true')
    })
  })

  describe('Compact variant', () => {
    it('renders with compact styling', () => {
      render(<RatePerformanceCTA rateUrl={mockRateUrl} variant="compact" />)
      
      const link = screen.getByRole('link')
      expect(link).toHaveTextContent('Rate')
      expect(link.className).toContain('shrink-0')
    })

    it('has smaller text size', () => {
      const { container } = render(
        <RatePerformanceCTA rateUrl={mockRateUrl} variant="compact" />
      )
      const link = container.querySelector('a')
      expect(link?.className).toMatch(/text-xs|text-sm/)
    })
  })

  describe('Accessibility', () => {
    it('is keyboard accessible', () => {
      render(<RatePerformanceCTA rateUrl={mockRateUrl} />)
      
      const link = screen.getByRole('link')
      expect(link).toHaveAttribute('href', mockRateUrl)
      // Links are natively keyboard accessible
    })

    it('has focus styles', () => {
      const { container } = render(<RatePerformanceCTA rateUrl={mockRateUrl} />)
      const link = container.querySelector('a')
      expect(link?.className).toContain('focus:outline-none')
      expect(link?.className).toContain('focus:ring-2')
    })

    it('provides descriptive aria-label', () => {
      render(<RatePerformanceCTA rateUrl={mockRateUrl} />)
      
      const link = screen.getByRole('link')
      expect(link).toHaveAttribute('aria-label', 'Rate this performance')
    })

    it('marks icon as decorative', () => {
      const { container } = render(<RatePerformanceCTA rateUrl={mockRateUrl} />)
      
      const icon = container.querySelector('svg')
      expect(icon).toHaveAttribute('aria-hidden', 'true')
    })
  })

  describe('Custom styling', () => {
    it('accepts custom className', () => {
      const { container } = render(
        <RatePerformanceCTA
          rateUrl={mockRateUrl}
          className="custom-class"
        />
      )
      const link = container.querySelector('a')
      expect(link?.className).toContain('custom-class')
    })
  })

  describe('Mobile behavior', () => {
    it('has minimum touch target size', () => {
      const { container } = render(<RatePerformanceCTA rateUrl={mockRateUrl} />)
      const link = container.querySelector('a')
      expect(link?.className).toContain('min-h-[44px]')
    })

    it('inline variant maintains touch target', () => {
      const { container } = render(
        <RatePerformanceCTA rateUrl={mockRateUrl} variant="inline" />
      )
      const link = container.querySelector('a')
      expect(link?.className).toContain('min-h-[44px]')
    })

    it('compact variant has adequate touch target', () => {
      const { container } = render(
        <RatePerformanceCTA rateUrl={mockRateUrl} variant="compact" />
      )
      const link = container.querySelector('a')
      expect(link?.className).toContain('min-h-[40px]')
    })
  })
})
