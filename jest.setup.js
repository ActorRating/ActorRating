// Add custom jest matchers from jest-dom
require('@testing-library/jest-dom')

// prisma.ts validates DATABASE_URL at import time. CI sets this; local runs may not.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    'postgresql://postgres:postgres@localhost:5432/actorrating'
}
