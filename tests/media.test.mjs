// Bestandsnaam-normalisatie van src/collections/Media.ts. Draai met `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { normalizeFilename } from '../src/collections/Media.ts'

test('normalizeFilename: kleine letters, koppeltekens, geen rare tekens', () => {
  assert.equal(normalizeFilename('LED Verlichting Winkel.JPG'), 'led-verlichting-winkel.jpg')
  assert.equal(normalizeFilename('Café  Één_(2) final!!.Png'), 'cafe-een-2-final.png')
  assert.equal(normalizeFilename('foto.v2.jpeg'), 'foto-v2.jpeg')
  assert.equal(normalizeFilename('README'), 'readme')
  assert.equal(normalizeFilename('.jpg'), 'jpg')
  assert.equal(normalizeFilename('???.jpg'), 'bestand.jpg')
})
