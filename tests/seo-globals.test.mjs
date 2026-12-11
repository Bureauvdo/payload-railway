// robots.txt uit Instellingen en de Organization-JSON-LD uit Bedrijfsgegevens. `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { organizationJsonLd } from '../src/globals/Company.ts'
import { robotsTxt } from '../src/globals/Settings.ts'

test('robots.txt: /admin dicht, geblokkeerde bots, extra regels, sitemap', () => {
  assert.equal(robotsTxt({}), 'User-agent: *\nAllow: /\nDisallow: /admin\n')
  const txt = robotsTxt({ blockedBots: ['GPTBot', 'CCBot'], robotsExtra: ' Disallow: /x \n' }, 'https://k.nl')
  assert.match(txt, /User-agent: GPTBot\nDisallow: \/\n\nUser-agent: CCBot\nDisallow: \/\n/)
  assert.match(txt, /Disallow: \/x\n\nSitemap: https:\/\/k\.nl\/sitemap\.xml\n$/)
})

test('JSON-LD: niets zonder naam, Organization zonder adres, LocalBusiness met adres', () => {
  assert.equal(organizationJsonLd({}, 'https://k.nl'), null)

  const org = organizationJsonLd(
    { name: 'K', phone: '', socials: { linkedin: 'https://linkedin.com/k', youtube: null }, openingHours: [] },
    'https://k.nl',
  )
  assert.deepEqual(org, {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': 'https://k.nl/#organization',
    name: 'K',
    url: 'https://k.nl',
    sameAs: ['https://linkedin.com/k'],
  })

  const lb = organizationJsonLd(
    {
      name: 'K',
      kvk: '123',
      logo: { url: '/api/media/file/logo.png' },
      address: { street: 'Straat 1', city: 'Hedel', postalCode: '', country: 'NL' },
      openingHours: [{ days: ['Monday', 'Friday'], opens: '09:00', closes: '17:00' }],
    },
    'https://k.nl',
  )
  assert.equal(lb['@type'], 'LocalBusiness')
  assert.equal(lb.logo, 'https://k.nl/api/media/file/logo.png')
  assert.equal(lb.image, lb.logo)
  assert.deepEqual(lb.address, { '@type': 'PostalAddress', streetAddress: 'Straat 1', addressLocality: 'Hedel', addressCountry: 'NL' })
  assert.deepEqual(lb.identifier, { '@type': 'PropertyValue', propertyID: 'KvK', value: '123' })
  assert.equal(lb.openingHoursSpecification[0].dayOfWeek[1], 'Friday')
  assert.equal('sameAs' in lb, false)
})

test('JSON-LD: eigen bedrijfstype en coördinaten', () => {
  const lb = organizationJsonLd(
    {
      name: 'K',
      businessType: 'HomeAndConstructionBusiness',
      geo: { latitude: 51.5, longitude: 3.6 },
      address: { street: 'Straat 1', city: 'Plaats' },
    },
    'https://k.nl',
  )
  assert.equal(lb['@type'], 'HomeAndConstructionBusiness')
  assert.deepEqual(lb.geo, { '@type': 'GeoCoordinates', latitude: 51.5, longitude: 3.6 })
  assert.equal(organizationJsonLd({ name: 'K', geo: { latitude: 51.5 } }, 'https://k.nl').geo, undefined)
})
