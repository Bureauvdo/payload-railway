import { getPayload } from 'payload'

import config from '@/payload.config'
import { isNoise, normalizePath } from './redirects'

// Registreert een URL die een 404 gaf (eis 6.7) in admin → SEO & marketing → 404-meldingen.
// Wordt aangeroepen door de catch-all-route van de SEO-pagina's. Gooit nooit: een 404 blijft een 404.
// ponytail: lezen + ophogen is niet atomair; bij gelijktijdige hits kan er één verloren gaan.
export async function logNotFound(rawPath: string): Promise<void> {
  try {
    const path = normalizePath(rawPath)
    if (isNoise(path)) return
    const payload = await getPayload({ config: await config })
    const lastSeen = new Date().toISOString()
    const { docs } = await payload.find({
      collection: 'not-found-urls',
      where: { path: { equals: path } },
      limit: 1,
      depth: 0,
    })
    if (docs[0]) {
      await payload.update({
        collection: 'not-found-urls',
        id: docs[0].id,
        data: { hits: (docs[0].hits ?? 0) + 1, lastSeen },
      })
    } else {
      await payload.create({ collection: 'not-found-urls', data: { path, hits: 1, lastSeen } })
    }
  } catch {}
}
