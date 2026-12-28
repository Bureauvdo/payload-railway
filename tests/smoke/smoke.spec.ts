import { expect, test } from '@playwright/test'

// Algemene smoke tests die voor elke Payload + Next.js site werken.
// Site-specifieke checks (bv. een contactformulier) kun je als extra
// *.spec.ts-bestand in deze map zetten; ze draaien dan automatisch mee.

test('homepage geeft geen serverfout en geen JavaScript-crash', async ({ page }) => {
  const jsErrors: string[] = []
  page.on('pageerror', (error) => jsErrors.push(error.message))

  const response = await page.goto('/', { waitUntil: 'load' })
  expect(response, 'geen antwoord van de server').not.toBeNull()
  // < 500: een 404 is oké in CI (lege database, nog geen homepage-content).
  expect(response!.status(), 'statuscode van de homepage').toBeLessThan(500)

  // Geeft React/Next.js de kans om te hydrateren en eventuele fouten te gooien.
  await page.waitForTimeout(1_000)
  expect(jsErrors, 'JavaScript-fouten in de browser').toEqual([])
})

test('Payload-admin laadt en toont het inlogscherm', async ({ page }) => {
  const response = await page.goto('/admin')
  expect(response, 'geen antwoord van de server').not.toBeNull()
  expect(response!.status(), 'statuscode van /admin').toBeLessThan(400)

  // Login- of "eerste gebruiker aanmaken"-scherm; beide hebben een e-mailveld.
  await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible({
    timeout: 20_000,
  })
})

test('Payload REST-API reageert', async ({ request }) => {
  const response = await request.get('/api/access')
  expect(response.status(), 'statuscode van /api/access').toBe(200)
  expect(response.headers()['content-type'] ?? '').toContain('application/json')
})

test('SEO: robots.txt en sitemap.xml bestaan, niet-live domein krijgt noindex', async ({ request }) => {
  const robots = await request.get('/robots.txt')
  expect(robots.status(), 'statuscode van /robots.txt').toBe(200)
  expect(await robots.text()).toContain('Disallow: /admin')
  expect((await request.get('/sitemap.xml')).status(), 'statuscode van /sitemap.xml').toBe(200)

  // CI draait zonder SITE_URL op localhost → nooit indexeerbaar.
  const home = await request.get('/')
  expect(home.headers()['x-robots-tag'], 'X-Robots-Tag op /').toContain('noindex')
})

// Alleen in CI: maakt de eerste gebruiker en een concept aan (nooit in je eigen lokale database).
test('concepten van globals zijn niet openbaar via de API', async ({ request, playwright, baseURL }) => {
  test.skip(!process.env.CI, 'alleen in CI')
  const { globals = {} } = await (await request.get('/api/access')).json()
  const slug = Object.keys(globals).find((s) => globals[s].read)
  test.skip(!slug, 'geen openbare global')

  // Vast wachtwoord: bij een retry bestaat de gebruiker al. Dan moet de test opnieuw falen,
  // niet zichzelf overslaan (dat telt als 'flaky' en dus groen).
  const user = { email: 'smoke@example.com', password: 'alleen-voor-de-ci-database' }
  const admin = await playwright.request.newContext({ baseURL })
  await admin.post('/api/users/first-register', { data: { ...user, 'confirm-password': user.password } })
  const { token } = await (await admin.post('/api/users/login', { data: user })).json()
  test.skip(!token, 'geen testgebruiker (database niet leeg, of extra verplichte velden)')

  const url = `/api/globals/${slug}?draft=true`
  const headers = { Authorization: `JWT ${token}` }
  // Met taal: op een meertalige site met `fallback: false` slaat Payload zonder locale niets op.
  const urlNl = `${url}&locale=nl`
  await admin.post(urlNl, { headers, data: { seo: { title: 'smoke-concept' } } })
  // Ingelogd is het concept er wel; zo weten we dat de controle hieronder iets bewijst.
  expect(await (await admin.get(urlNl, { headers })).text()).toContain('smoke-concept')
  await admin.dispose()

  for (const u of [url, urlNl]) {
    const anoniem = await request.get(u)
    expect(anoniem.status(), `statuscode van ${u}`).toBe(200)
    expect(await anoniem.text(), 'concept zichtbaar zonder inlog').not.toContain('smoke-concept')
  }
  expect((await request.get(`/api/globals/${slug}/versions`)).status(), 'versies zonder inlog').toBe(403)
})
