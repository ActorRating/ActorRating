import { renderShareTemplate } from '@/lib/imageTemplates/shareTemplate'

// TODO: Skip size assertion - next/og ImageResponse uses dynamic imports incompatible with Jest.
// Mock returns minimal buffer; real output size can't be tested without full Next.js environment.
test.skip('og template renders > 10KB', async () => {
  const res = renderShareTemplate({ actorName: 'Demo Actor', score: 88, size: 'og' })
  const buf = Buffer.from(await res.arrayBuffer())
  expect(buf.length).toBeGreaterThan(10 * 1024)
})

