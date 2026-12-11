import type { GlobalConfig } from 'payload'

import type { Company as CompanyData } from '@/payload-types'

// Bedrijfsgegevens op één plek (SEO-eis 7.1). Footer, contactpagina, sticky mobiele balk
// en de Organization/LocalBusiness-JSON-LD lezen hieruit via getCompany()
// (src/content/company.tsx); nooit op meerdere plekken hardcoden (eis 7.2).

const matches = (re: RegExp, msg: string) => (v: unknown) => !v || re.test(String(v)) || msg
const time = matches(/^([01]\d|2[0-3]):[0-5]\d$/, 'Schrijf als 09:00.')
const https = matches(/^https:\/\//, 'Volledige link, beginnend met https://.')

export const DAYS = {
  Monday: 'maandag',
  Tuesday: 'dinsdag',
  Wednesday: 'woensdag',
  Thursday: 'donderdag',
  Friday: 'vrijdag',
  Saturday: 'zaterdag',
  Sunday: 'zondag',
}

export const Company: GlobalConfig = {
  slug: 'company',
  label: 'Bedrijfsgegevens',
  admin: { group: 'SEO & marketing' },
  fields: [
    { name: 'name', type: 'text', label: 'Bedrijfsnaam' },
    {
      name: 'businessType',
      type: 'select',
      label: 'Soort bedrijf (voor Google)',
      admin: { description: 'Zo specifiek mogelijk. Leeg = LocalBusiness (met adres) of Organization.' },
      // ponytail: korte lijst; meer typen op https://schema.org/LocalBusiness, voeg toe als een site er een nodig heeft
      options: [
        'HomeAndConstructionBusiness',
        'GeneralContractor',
        'Store',
        'ProfessionalService',
        'Restaurant',
        'MedicalBusiness',
        'AutomotiveBusiness',
        'LegalService',
        'FinancialService',
      ].map((v) => ({ value: v, label: v })),
    },
    {
      name: 'description',
      type: 'textarea',
      label: 'Korte omschrijving',
      admin: { description: 'Eén of twee zinnen: wat doet het bedrijf, voor wie. Voor Google en AI (llms.txt).' },
    },
    { name: 'logo', type: 'upload', relationTo: 'media', admin: { description: 'Bij voorkeur PNG of SVG.' } },
    {
      name: 'address',
      type: 'group',
      label: 'Adres',
      fields: [
        { name: 'street', type: 'text', label: 'Straat en huisnummer' },
        { name: 'postalCode', type: 'text', label: 'Postcode' },
        { name: 'city', type: 'text', label: 'Plaats' },
        { name: 'country', type: 'text', label: 'Land (landcode)', defaultValue: 'NL' },
      ],
    },
    {
      name: 'geo',
      type: 'group',
      label: 'Coördinaten',
      admin: { description: 'Optioneel. In Google Maps: rechtsklik op de plek → de getallen kopiëren.' },
      fields: [
        { name: 'latitude', type: 'number', label: 'Breedtegraad', admin: { step: 0.000001, width: '50%' } },
        { name: 'longitude', type: 'number', label: 'Lengtegraad', admin: { step: 0.000001, width: '50%' } },
      ],
    },
    { name: 'phone', type: 'text', label: 'Telefoon', admin: { placeholder: '+31 20 123 4567' } },
    { name: 'email', type: 'email', label: 'E-mail' },
    { name: 'kvk', type: 'text', label: 'KvK-nummer' },
    {
      name: 'openingHours',
      type: 'array',
      label: 'Openingstijden',
      admin: { description: 'Eén regel per blok gelijke tijden, bv. ma t/m vr 09:00–17:00. Gesloten dagen weglaten.' },
      fields: [
        {
          name: 'days',
          type: 'select',
          hasMany: true,
          required: true,
          label: 'Dagen',
          options: Object.entries(DAYS).map(([value, label]) => ({ value, label })),
        },
        { name: 'opens', type: 'text', required: true, label: 'Open', validate: time, admin: { placeholder: '09:00' } },
        { name: 'closes', type: 'text', required: true, label: 'Dicht', validate: time, admin: { placeholder: '17:00' } },
      ],
    },
    {
      name: 'socials',
      type: 'group',
      label: 'Social media',
      fields: ['linkedin', 'instagram', 'facebook', 'tiktok', 'youtube'].map((name) => ({
        name,
        type: 'text' as const,
        validate: https,
      })),
    },
  ],
}

// Laat lege waarden weg: schema.org wil geen lege strings of lege lijsten.
const clean = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)))

// Organization- of LocalBusiness-JSON-LD (eis 7.2). Met een bezoekadres → LocalBusiness
// (lokale SEO, openingstijden); anders Organization. Zonder naam: niets.
export function organizationJsonLd(c: Partial<CompanyData>, base: string) {
  if (!c.name) return null
  const abs = (url?: string | null) => (url ? new URL(url, base).href : undefined)
  const logo = c.logo && typeof c.logo === 'object' ? abs(c.logo.url) : undefined
  const a = c.address
  const local = Boolean(a?.street && a?.city)

  return clean({
    '@context': 'https://schema.org',
    '@type': c.businessType || (local ? 'LocalBusiness' : 'Organization'),
    '@id': `${base}/#organization`,
    name: c.name,
    description: c.description,
    url: base,
    logo,
    image: local ? logo : undefined,
    telephone: c.phone,
    email: c.email,
    identifier: c.kvk ? { '@type': 'PropertyValue', propertyID: 'KvK', value: c.kvk } : undefined,
    address:
      a && (a.street || a.city)
        ? clean({
            '@type': 'PostalAddress',
            streetAddress: a.street,
            postalCode: a.postalCode,
            addressLocality: a.city,
            addressCountry: a.country,
          })
        : undefined,
    geo:
      c.geo?.latitude != null && c.geo?.longitude != null
        ? { '@type': 'GeoCoordinates', latitude: c.geo.latitude, longitude: c.geo.longitude }
        : undefined,
    openingHoursSpecification: local
      ? c.openingHours?.map((h) => ({
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: h.days,
          opens: h.opens,
          closes: h.closes,
        }))
      : undefined,
    sameAs: Object.values(c.socials ?? {}).filter((v): v is string => typeof v === 'string' && v !== ''),
  })
}
