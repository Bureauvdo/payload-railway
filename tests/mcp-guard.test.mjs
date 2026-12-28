// Vangnet voor wijzigingen via Claude (/api/mcp): alleen wat je meestuurt verandert, een update
// maakt nooit iets leeg, en gelijktijdige wijzigingen overschrijven elkaar niet. Zie docs/MCP.md.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { clear, guardMcpEndpoint, mcpGuard, mcpResponse } =
  await import('../src/content/mcp-guard.ts')

const text = (t) => ({ type: 'text', text: t, version: 1 })
const rich = (...children) => ({
  root: { type: 'root', children, direction: null, format: '', indent: 0, version: 1 },
})
const p = (...children) => ({ type: 'paragraph', version: 1, children })

const fields = [
  { name: 'heroTitle', type: 'text', defaultValue: 'Welkom' },
  { name: 'heroSubtitle', type: 'textarea' },
  { name: 'heroImage', type: 'upload', relationTo: 'media' },
  { name: 'toon', type: 'checkbox' },
  { name: 'intro', type: 'richText' },
  {
    name: 'producten',
    type: 'array',
    fields: [
      { name: 'titel', type: 'text' },
      { name: 'foto', type: 'upload', relationTo: 'media' },
    ],
  },
  { type: 'row', fields: [{ name: 'reviewScore', type: 'text', defaultValue: '[9,4]' }] },
  {
    name: 'seo',
    type: 'group',
    fields: [
      { name: 'title', type: 'text' },
      { name: 'description', type: 'text' },
    ],
  },
  { name: 'previewLink', type: 'text', virtual: true },
  { name: 'updatedBy', type: 'relationship', relationTo: 'users' },
  { name: '_status', type: 'select', options: ['draft', 'published'] },
]
const live = {
  id: 1,
  heroTitle: 'Lekker wonen',
  heroSubtitle: 'Oud',
  heroImage: 7,
  toon: true,
  intro: rich(p(text('Live'))),
  producten: [
    { id: 'a', titel: 'Bank', foto: 3 },
    { id: 'b', titel: 'Stoel', foto: 4 },
  ],
  reviewScore: '9,6',
  seo: { title: 'Oude title', description: 'Description' },
  _status: 'published',
  updatedAt: '2026-12-08T00:00:00.000Z',
}
const run = async (
  data,
  {
    as = 'global',
    doc = live,
    draft = null,
    args = {},
    sent = data,
    call = { args: sent },
    operation = 'update',
    locale,
    raw = {}, // alle talen: { live, version }
  } = {},
) => {
  const read = async (o) => (o.draft && draft) || (typeof doc === 'function' ? doc() : doc)
  const versions = async () => ({ docs: raw.version ? [{ version: raw.version }] : [] })
  const saved = []
  const save = async (v) => void saved.push(v)
  const req = {
    locale,
    context: call ? { mcp: call } : {},
    payload: {
      config: { localization: {} },
      db: {
        defaultIDType: 'number',
        findGlobal: async () => raw.live ?? {},
        findOne: async () => raw.live ?? null,
        findGlobalVersions: versions,
        findVersions: versions,
        createGlobalVersion: save,
        createVersion: save,
      },
      findGlobal: read,
      findByID: read,
    },
  }
  const entity = { slug: 'x', fields, versions: { drafts: {} } }
  const out = await mcpGuard({
    args: { data, ...(as === 'collection' && { id: '1' }), ...args },
    [as]: entity,
    operation,
    req,
  })
  return { ...out, call, req, saved }
}

test('één veld wijzigen laat al het andere zoals het live staat', async () => {
  const { data, call } = await run({ heroSubtitle: 'Nieuw', seo: { title: 'Nieuwe title' } })
  const { id: _i, _status: _s, updatedAt: _u, ...rest } = live
  assert.deepEqual(data, {
    ...rest,
    heroSubtitle: 'Nieuw',
    seo: { title: 'Nieuwe title', description: 'Description' },
  })
  assert.deepEqual(call.report, ['heroSubtitle', 'seo.title'])
})

test('meertalig: een ontbrekende vertaling wordt niet in de hoofdtaal opgeslagen', async () => {
  const { req } = await run({ heroSubtitle: 'Neu' }, { locale: 'de' })
  assert.equal(req.fallbackLocale, false)
})

test('leeg over gevuld geeft een fout; leeg over leeg en false mogen', async () => {
  for (const leeg of [
    { heroSubtitle: '' },
    { heroSubtitle: null },
    { heroSubtitle: 'null' },
    { heroImage: null },
    { producten: [] },
    { intro: rich() },
    { intro: rich(p()) },
    { seo: { title: null } },
    { seo: null },
  ])
    await assert.rejects(
      run({ heroTitle: 'Nieuw', ...leeg }),
      /stuurt het leeg mee.*clearFields.*niets opgeslagen/s,
      JSON.stringify(leeg),
    )
  const { data } = await run(
    { heroSubtitle: null, toon: false },
    { doc: { ...live, heroSubtitle: null } },
  )
  assert.equal(data.toon, false)
})

test('lijsten: rijen horen bij hun id, ontbrekende rijen geven een fout', async () => {
  const { data } = await run({
    producten: [
      { id: 'b', titel: 'Kruk' },
      { id: 'a' },
      { titel: 'Nieuw' },
      { id: 'a', titel: 'Kopie' },
    ],
  })
  assert.deepEqual(data.producten, [
    { id: 'b', titel: 'Kruk', foto: 4 },
    { id: 'a', titel: 'Bank', foto: 3 },
    { titel: 'Nieuw' },
    { titel: 'Kopie' },
  ])
  await assert.rejects(
    run({ producten: [{ id: 'a', titel: 'Bank 2' }] }),
    /ontbreken: "Stoel" \(id b\)/,
  )
  await assert.rejects(run({ producten: [{ titel: 'Bank' }, { titel: 'Stoel' }] }), /ontbreken/)
})

test('lijst die nog nooit is opgeslagen: standaardrijen krijgen steeds een ander id', async () => {
  let n = 0
  const doc = () => ({
    ...live,
    producten: live.producten.map((r) => ({ ...r, id: `nieuw-${n++}` })),
  })
  const rij = (titel, foto) => ({ id: 'oud', titel, foto })
  const { data, call } = await run(
    { producten: [rij('Sofa', 3), rij('Stuhl', 4), { titel: 'Tisch' }] },
    { doc },
  )
  assert.deepEqual(data.producten, [
    { titel: 'Sofa', foto: 3 },
    { titel: 'Stuhl', foto: 4 },
    { titel: 'Tisch' },
  ])
  assert.deepEqual(call.report, ['producten'])
  const fout = (producten, melding) => assert.rejects(run({ producten }, { doc }), melding)
  await fout([rij('Sofa', 3)], /nog niet opgeslagen.*alle 2 rijen.*"Bank", "Stoel"/s)
  await fout([rij('Sofa', 3), { titel: 'Stuhl' }], /in rij 2 ontbreekt: foto/)
  await fout([rij('Sofa', 3), rij('Stuhl', null)], /producten\.2\.foto is nu gevuld/)
  await assert.rejects(
    run({}, { doc, call: { args: {}, clear: ['producten.nieuw-0'] } }),
    /Sla eerst de hele lijst op/,
  )
})

test('select gaat nooit mee: Payload slaat de versie er onvolledig door op', async () => {
  const args = { select: { heroTitle: true } }
  assert.equal('select' in (await run({ heroTitle: 'x' }, { args })), false)
  assert.equal('select' in (await run({ heroTitle: 'x' }, { args, operation: 'create' })), false)
})

test('meertalig: de andere taal komt uit live, niet uit een onvolledige of conceptversie', async () => {
  const beide = { heroTitle: { nl: 'Welkom', de: 'Willkommen' }, producten: { nl: [], de: null } }
  const raw = { live: { id: 1, ...beide }, version: { heroTitle: { nl: 'Welkom' } } }
  for (const as of ['global', 'collection']) {
    const { saved } = await run({ heroTitle: 'x' }, { as, raw, locale: 'nl' })
    assert.equal(saved.length, 1)
    assert.deepEqual(saved[0].versionData, raw.live)
  }
  // Gelijk aan live (leeg = ontbrekend), nog nooit opgeslagen, of verder op een concept: niets doen.
  const gelijk = { live: raw.live, version: { ...beide, producten: {}, _status: 'published' } }
  assert.deepEqual((await run({ heroTitle: 'x' }, { raw: gelijk })).saved, [])
  assert.deepEqual((await run({ heroTitle: 'x' }, { raw: { version: beide } })).saved, [])
  const draft = { ...live, _status: 'draft', updatedAt: '2026-12-09T00:00:00.000Z' }
  assert.deepEqual((await run({ heroTitle: 'x' }, { raw, draft, args: { draft: true } })).saved, [])
  // Een geweigerde wijziging laat ook geen versie achter.
  const geweigerd = run({ heroTitle: '' }, { raw })
  await assert.rejects(geweigerd, /leeg mee/)
})

test('onbekende velden, bulk-updates en locale "all" worden geweigerd', async () => {
  await assert.rejects(
    run({}, { sent: { title: 'x' } }),
    /Onbekend veld: title\. Bestaande velden: heroTitle/,
  )
  await assert.rejects(
    run({ heroTitle: 'x' }, { as: 'collection', args: { id: undefined } }),
    /één voor één/,
  )
  await assert.rejects(run({ heroTitle: 'x' }, { locale: 'all' }), /één taal/)
})

test('richText: kapotte opbouw geeft een fout, weggelaten standaardwaarden worden aangevuld', async () => {
  for (const kapot of [
    { type: 'paragraph', text: 'x' },
    { type: 'blaat', children: [text('x')] },
    { type: 'heading', children: [text('x')] },
    p({ type: 'link', children: [text('x')] }),
  ])
    await assert.rejects(
      run({ intro: rich(kapot, p(text('x'))) }),
      /intro: /,
      JSON.stringify(kapot),
    )
  const { data } = await run({
    intro: rich({
      type: 'list',
      listType: 'number',
      children: [{ type: 'listitem', children: [text('x')] }],
    }),
  })
  const list = data.intro.root.children[0]
  assert.equal(list.tag, 'ol')
  assert.equal(list.children[0].value, 1)
  assert.equal(list.children[0].children[0].mode, 'normal')
})

test('concepten: verder bouwen, publiceren en live houden', async () => {
  const draft = {
    ...live,
    heroTitle: 'Concept',
    _status: 'draft',
    updatedAt: '2026-12-09T00:00:00.000Z',
  }
  // Tweede conceptwijziging bouwt op de eerste; publiceren neemt het concept mee.
  assert.equal(
    (await run({ heroSubtitle: 'x' }, { draft, args: { draft: true } })).data.heroTitle,
    'Concept',
  )
  assert.equal((await run({ _status: 'published' }, { draft })).data.heroTitle, 'Concept')
  // Een gewone wijziging publiceert andermans concept niet, en zegt dat het er is.
  const gewoon = await run({ heroSubtitle: 'x' }, { draft, as: 'collection' })
  assert.equal(gewoon.data.heroTitle, 'Lekker wonen')
  assert.equal(gewoon.data._status, 'published') // anders ging de live pagina offline
  assert.equal(gewoon.id, 1)
  assert.match(gewoon.call.warning, /nieuwer concept/)
  // _status: draft met inhoud = als concept opslaan, niet de live tekst overschrijven.
  assert.equal((await run({ heroTitle: 'x', _status: 'draft' })).draft, true)
  assert.equal((await run({ _status: 'draft' }, { as: 'collection' })).draft, undefined) // offline halen
})

test('clearFields: veld, groepveld, rij en veld in een rij', () => {
  const doe = (path) => {
    const notes = { errors: [], changes: [] }
    return { ...clear(fields, live, path, notes), notes }
  }
  assert.equal(doe('heroImage').heroImage, null)
  assert.deepEqual(doe('seo.title').seo, { title: null, description: 'Description' })
  assert.deepEqual(doe('producten').producten, [])
  assert.deepEqual(doe('producten.a').producten, [live.producten[1]])
  assert.deepEqual(doe('producten.a.foto').producten[0], { id: 'a', titel: 'Bank', foto: null })
  assert.match(doe('blaat').notes.errors[0], /bestaat niet/)
  assert.match(doe('producten.z').notes.errors[0], /geen rij/)
})

test('admin en vervolgbewerkingen blijven onaangeroerd', async () => {
  assert.deepEqual((await run({ heroSubtitle: '' }, { call: null })).data, { heroSubtitle: '' })
  assert.deepEqual((await run({ heroSubtitle: '' }, { call: { args: {}, used: true } })).data, {
    heroSubtitle: '',
  })
})

test('antwoord: fouten zijn echte fouten, zonder SQL', () => {
  const res = (t) => mcpResponse({ content: [{ type: 'text', text: t }] }, {}, { context: {} })
  assert.equal(res('Error updating global "home": mis').isError, true)
  assert.doesNotMatch(res('Error: Failed query: insert into "users"').content[0].text, /insert/)
  assert.equal(res('Global "home": …').isError, undefined)
})

test('wijzigingen lopen één voor één, ook na een fout; lezen wacht niet', async () => {
  const log = []
  const endpoint = {
    path: '/mcp',
    method: 'post',
    handler: async (req) => {
      const { name } = JSON.parse(req.body).params
      log.push(`start ${name}`)
      await new Promise((r) => setTimeout(r, 10))
      log.push(`klaar ${name}`)
      if (name === 'updateB') throw new Error('mis')
      return new Response('ok')
    },
  }
  const { handler } = guardMcpEndpoint({ endpoints: [endpoint] }).endpoints[0]
  const send = (name) =>
    handler({
      text: async () => JSON.stringify({ method: 'tools/call', params: { name } }),
      context: {},
    })
  await Promise.allSettled(['updateA', 'updateB', 'updateC'].map(send))
  assert.deepEqual(log, [
    'start updateA',
    'klaar updateA',
    'start updateB',
    'klaar updateB',
    'start updateC',
    'klaar updateC',
  ])
  log.length = 0
  await Promise.all(['findA', 'findB'].map(send))
  assert.deepEqual(log.slice(0, 2), ['start findA', 'start findB'])
})
