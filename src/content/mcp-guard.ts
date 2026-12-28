import { isDeepStrictEqual } from 'node:util'

import {
  APIError,
  flattenTopLevelFields,
  type Config,
  type Field,
  type PayloadRequest,
} from 'payload'
// zod komt mee met @payloadcms/plugin-mcp, dat het voor `parameters` verwacht.
import { z } from 'zod'

// Vangnet voor wijzigingen via Claude (/api/mcp). CORE. Zie docs/MCP.md.
//
// De regel: een update verandert alleen wat je meestuurt en maakt nooit iets leeg. Een leeg veld
// of een ontbrekende rij over bestaande inhoud is bijna altijd een vergissing van het model, dus
// dat geeft een fout met uitleg. Echt leegmaken of een rij verwijderen kan alleen met clearFields.
//
// Hoe het werkt: guardMcpEndpoint zet de ruwe aanroep op req.context.mcp en laat wijzigingen één
// voor één lopen; de hook mcpGuard (beforeOperation) controleert en vult aan; mcpResponse zet in
// het antwoord wat er echt veranderd is.

type Obj = Record<string, unknown>
type Call = { args: Obj; clear?: string[]; used?: boolean; report?: string[]; warning?: string }
type AnyField = Field & {
  name?: string
  virtual?: unknown
  hasMany?: boolean
  fields?: Field[]
  blocks?: { slug: string; fields: Field[] }[]
  editor?: { editorConfig?: { features?: { nodes?: { node: { getType?: () => string } }[] } } }
}
type Entity = { slug: string; fields: Field[]; versions?: { drafts?: unknown } | boolean }

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
// Volgorde van sleutels telt niet: Postgres (jsonb) geeft richText anders gesorteerd terug.
const same = (a: unknown, b: unknown) => isDeepStrictEqual(a ?? null, b ?? null)
const isGroup = (f: AnyField) => ['group', 'tab'].includes(f.type) // benoemde tab = type 'tab'
const isRows = (f: AnyField) => ['array', 'blocks'].includes(f.type)
const rowFields = (f: AnyField, row: Obj): Field[] =>
  f.type === 'blocks'
    ? (f.blocks?.find((b) => b.slug === row.blockType)?.fields ?? [])
    : (f.fields ?? [])
const fieldsOf = (fields: Field[]) =>
  (flattenTopLevelFields(fields) as AnyField[]).filter((f) => f.name) as (AnyField & {
    name: string
  })[]

// ── richText ────────────────────────────────────────────────────────────────
type Node = Obj & { type?: string; children?: Node[] }
const PARENTS = [
  'root',
  'paragraph',
  'heading',
  'quote',
  'list',
  'listitem',
  'link',
  'autolink',
  'table',
  'tablerow',
  'tablecell',
]
const LEAVES = [
  'text',
  'linebreak',
  'tab',
  'horizontalrule',
  'upload',
  'block',
  'inlineBlock',
  'relationship',
]

const hasContent = (n: Node): boolean =>
  n.type === 'text'
    ? Boolean(String(n.text ?? '').trim())
    : Array.isArray(n.children)
      ? n.children.some(hasContent)
      : !['linebreak', 'tab', undefined].includes(n.type)

const isEmpty = (v: unknown): boolean => {
  if (v === null || v === undefined) return true
  if (typeof v === 'string') return ['', 'null', 'undefined'].includes(v.trim())
  if (Array.isArray(v)) return v.length === 0
  if (!isObj(v)) return false
  if (isObj(v.root)) return !hasContent(v.root as Node)
  return Object.values(v).every(isEmpty)
}

// Payload slaat ook kapotte richText op; de site toont dan niets of crasht. Dus zelf controleren.
// Weggelaten standaardwaarden (format, indent, …) vullen we aan, zodat de admin-editor hem opent.
const checkNode = (n: Node, types: Set<string>, at: string, errors: string[], index = 0): Node => {
  const type = String(n?.type)
  const bad = (why: string) => {
    errors.push(`${at}: ${why}`)
    return n
  }
  if (!types.has(type))
    return bad(`onbekend teksttype "${type}". Mogelijk: ${[...types].join(', ')}.`)
  if (type === 'text')
    return typeof n.text === 'string'
      ? { detail: 0, format: 0, mode: 'normal', style: '', version: 1, ...n }
      : bad('een text-node heeft "text" nodig.')
  if (type === 'heading' && !/^h[1-6]$/.test(String(n.tag)))
    return bad('een heading heeft "tag" nodig (h2, h3 of h4).')
  if (type === 'list' && !['bullet', 'number', 'check'].includes(String(n.listType)))
    return bad('een list heeft "listType" nodig (bullet, number of check).')
  if (type === 'link' && !(isObj(n.fields) && (n.fields.url || n.fields.doc)))
    return bad('een link heeft "fields" met "url" (of "doc") nodig.')
  if (type === 'upload' && !n.value) return bad('een upload heeft "value" (het media-id) nodig.')
  if (!PARENTS.includes(type) && !Array.isArray(n.children)) return n
  if (!Array.isArray(n.children))
    return bad(`"${type}" heeft "children" nodig; tekst hoort in een text-node daarin.`)
  return {
    direction: null,
    format: '',
    indent: 0,
    version: 1,
    ...(type === 'list' && { tag: n.listType === 'number' ? 'ol' : 'ul', start: 1 }),
    ...(type === 'listitem' && { value: index + 1 }),
    ...n,
    children: n.children.map((c, i) => checkNode(c, types, at, errors, i)),
  }
}
const checkRich = (f: AnyField, value: unknown, at: string, errors: string[]) => {
  if (!isObj(value) || !isObj(value.root)) return value
  const nodes = f.editor?.editorConfig?.features?.nodes ?? []
  const own = nodes.map(({ node }) => node.getType?.()).filter((t): t is string => Boolean(t))
  // Zonder editor-info (andere Payload-versie) alle bekende types toestaan.
  const types = new Set([
    'root',
    'paragraph',
    'text',
    'linebreak',
    'tab',
    ...(own.length ? own : [...PARENTS, ...LEAVES]),
  ])
  return { ...value, root: checkNode(value.root as Node, types, at, errors) }
}

// ── samenvoegen ─────────────────────────────────────────────────────────────
// stored: id's van rijen die echt in de database staan. Een lijst die nog nooit is opgeslagen (ook:
// niet in deze taal) komt uit defaultValue; Payload geeft die rijen bij elk verzoek een ander id.
type Notes = { errors: string[]; changes: string[]; stored?: Set<string> }
const onlyDefaults = (rows: Obj[], { stored }: Notes) =>
  Boolean(stored && rows.length && !rows.some((r) => stored.has(String(r.id))))
const rowIds = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.flatMap((r) => [...(isObj(r) && r.id != null ? [String(r.id)] : []), ...rowIds(r)])
    : isObj(v)
      ? Object.values(v).flatMap(rowIds)
      : []
const label = (row: Obj) =>
  String(
    Object.entries(row).find(
      ([k, v]) => !['id', 'blockType'].includes(k) && typeof v === 'string' && v,
    )?.[1] ?? '',
  ).slice(0, 40)

// Wat er gestuurd is wint; ontbreekt een veld, dan de basis. Ook per subveld van een groep, en
// per rij van een lijst (op id).
export const merge = (fields: Field[], base: Obj, sent: Obj, notes: Notes, path = ''): Obj => {
  const out: Obj = {}
  for (const f of fieldsOf(fields)) {
    // _status en updatedBy bepalen we zelf. Virtuele velden en joins hebben geen kolom.
    if (['_status', 'updatedBy'].includes(f.name) || f.virtual || f.type === 'join') continue
    const at = path + f.name
    const was = base[f.name]
    if (!(f.name in sent)) {
      if (f.name in base) out[f.name] = was
      continue
    }
    const now = sent[f.name]
    if (isGroup(f) && isObj(now)) {
      out[f.name] = merge(f.fields ?? [], isObj(was) ? was : {}, now, notes, `${at}.`)
      continue
    }
    if (isEmpty(now) && !isEmpty(was)) {
      notes.errors.push(`${at} is nu gevuld en je stuurt het leeg mee.`)
      continue
    }
    if (isRows(f) && Array.isArray(now)) {
      out[f.name] = mergeRows(f, (was as Obj[] | null) ?? [], now as Obj[], notes, at)
      continue
    }
    out[f.name] = f.type === 'richText' ? checkRich(f, now, at, notes.errors) : now
    if (!same(out[f.name], was)) notes.changes.push(at)
  }
  return { ...sent, ...out }
}

// Gevulde velden die in de gestuurde rij ontbreken.
const omitted = (fields: Field[], base: Obj, sent: Obj, path = ''): string[] =>
  fieldsOf(fields).flatMap((f) => {
    const was = base[f.name]
    if (f.name === 'id' || f.virtual) return []
    if (!(f.name in sent)) return isEmpty(was) || was === false ? [] : [path + f.name]
    const now = sent[f.name]
    return isGroup(f) && isObj(was) && isObj(now)
      ? omitted(f.fields ?? [], was, now, `${path}${f.name}.`)
      : []
  })

// Standaardrijen hebben geen vast id, dus koppelen kan alleen op volgorde. Aanvullen zou bij een
// andere volgorde de verkeerde foto of link geven: daarom moet elke rij compleet meekomen.
const replaceDefaults = (f: AnyField, was: Obj[], now: Obj[], notes: Notes, at: string): Obj[] => {
  const intro = `${at}: deze lijst toont nog de standaardinhoud en is nog niet opgeslagen. Stuur`
  if (now.length < was.length) {
    const names = was.map((r) => `"${label(r)}"`).join(', ')
    notes.errors.push(`${intro} alle ${was.length} rijen compleet mee: ${names}.`)
    return now
  }
  const rows = now.map((row, i) => {
    const old = was[i] && was[i].blockType === row.blockType ? was[i] : {}
    const missing = omitted(rowFields(f, row), old, row).join(', ')
    if (missing)
      notes.errors.push(`${intro} elke rij compleet mee; in rij ${i + 1} ontbreekt: ${missing}.`)
    const own = { ...notes, changes: [] }
    const { id: _id, ...out } = merge(rowFields(f, row), old, row, own, `${at}.${i + 1}.`)
    return out
  })
  notes.changes.push(at)
  return rows
}

const mergeRows = (f: AnyField, was: Obj[], now: Obj[], notes: Notes, at: string): Obj[] => {
  if (onlyDefaults(was, notes)) return replaceDefaults(f, was, now, notes, at)
  const left = new Map(was.map((r) => [String(r.id), r]))
  const rows = now.map((row) => {
    const old = left.get(String(row.id))
    left.delete(String(row.id))
    if (old) return { ...merge(rowFields(f, row), old, row, notes, `${at}.${row.id}.`), id: old.id }
    // Nieuw, of een gekopieerde rij: een onbekend of dubbel id laat de database vallen.
    const { id: _id, ...fresh } = row
    notes.changes.push(`${at} (nieuwe rij "${label(row)}")`)
    return merge(rowFields(f, row), {}, fresh, { errors: notes.errors, changes: [] }, `${at}.`)
  })
  if (left.size)
    notes.errors.push(
      `${at}: deze bestaande rijen ontbreken: ${[...left.values()].map((r) => `"${label(r)}" (id ${r.id})`).join(', ')}. Stuur alle rijen mee, elk met hun id.`,
    )
  else if (
    !same(
      rows.map((r) => (r as Obj).id).filter(Boolean),
      was.map((r) => r.id),
    )
  )
    notes.changes.push(`${at} (volgorde)`)
  return rows
}

// clearFields: "tekst", "seo.title", "faq", "faq.<rij-id>" (rij weg) of "faq.<rij-id>.foto".
export const clear = (fields: Field[], data: Obj, path: string, notes: Notes, at = path): Obj => {
  const [name, ...rest] = path.split('.')
  const f = fieldsOf(fields).find((x) => x.name === name)
  if (!f || f.virtual || ['_status', 'updatedBy'].includes(name)) {
    notes.errors.push(
      `Veld "${at}" bestaat niet. Mogelijk: ${fieldsOf(fields)
        .map((x) => x.name)
        .join(', ')}.`,
    )
    return data
  }
  const value = data[name]
  if (!rest.length) {
    if (!isEmpty(value)) notes.changes.push(`${at} (leeggemaakt)`)
    const wipe = (g: AnyField): unknown =>
      isGroup(g)
        ? Object.fromEntries(
            fieldsOf(g.fields ?? [])
              .filter((x) => !x.virtual)
              .map((x) => [x.name, wipe(x)]),
          )
        : isRows(g) || g.hasMany
          ? []
          : null
    return { ...data, [name]: wipe(f) }
  }
  if (isGroup(f))
    return {
      ...data,
      [name]: clear(f.fields ?? [], isObj(value) ? value : {}, rest.join('.'), notes, at),
    }
  const rows = isRows(f) && Array.isArray(value) ? (value as Obj[]) : []
  const row = rows.find((r) => String(r.id) === rest[0])
  if (!row) {
    notes.errors.push(
      onlyDefaults(rows, notes)
        ? `"${at}": ${name} toont nog de standaardinhoud en is nog niet opgeslagen. Sla eerst de hele lijst op met update…, daarna kan een rij weg.`
        : `"${at}": ${name} heeft geen rij met id "${rest[0]}".`,
    )
    return data
  }
  if (rest.length === 1) {
    notes.changes.push(`${at} (rij "${label(row)}" verwijderd)`)
    return { ...data, [name]: rows.filter((r) => r !== row) }
  }
  return {
    ...data,
    [name]: rows.map((r) =>
      r === row ? clear(rowFields(f, r), r, rest.slice(1).join('.'), notes, at) : r,
    ),
  }
}

// ── de hook ─────────────────────────────────────────────────────────────────
const CONTROL = [
  'id',
  'where',
  'depth',
  'draft',
  'fallbackLocale',
  'locale',
  'select',
  'overrideLock',
  'createdAt',
  'updatedAt',
  'deletedAt',
  'globalType',
  '_status',
]
// De inhoud van een ruw document in alle talen, zonder velden die per opslag verschillen.
const content = (doc: Obj): unknown => {
  const strip = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(strip)
      : isObj(v) && !(v instanceof Date)
        ? Object.fromEntries(
            Object.entries(v)
              .map(([k, x]) => [k, strip(x)] as const)
              .filter(([, x]) => !isEmpty(x)),
          )
        : v
  const { id: _i, _status: _s, createdAt: _c, updatedAt: _u, globalType: _g, ...rest } = doc
  return strip(rest)
}

// Payload haalt bij een update de ándere talen uit de laatste versie, niet uit de live inhoud. Is
// die versie onvolledig, of een concept, dan zou een wijziging in de ene taal de andere wissen of
// ongevraagd publiceren. Wijkt hij af, dan eerst een versie van live. Draait in de transactie van
// de update: mislukt die, dan blijft ook deze versie niet staan.
const syncOtherLocales = async (
  entity: Entity,
  id: number | string | null,
  req: PayloadRequest,
) => {
  const { db } = req.payload
  const slug = entity.slug as never
  const last = { limit: 1, pagination: false, req } as const
  const latest = { latest: { equals: true } }
  const [live, versions] =
    id === null
      ? await Promise.all([
          db.findGlobal({ slug, req }),
          db.findGlobalVersions({ global: slug, where: latest, ...last }),
        ])
      : await Promise.all([
          db.findOne({ collection: slug, where: { id: { equals: id } }, req }),
          db.findVersions({
            collection: slug,
            where: { and: [{ parent: { equals: id } }, latest] },
            ...last,
          }),
        ])
  const version = versions.docs[0]?.version as Obj | undefined
  const doc = live as Obj | null
  if (!version || !doc || !Object.keys(doc).length || same(content(version), content(doc))) return
  const now = new Date().toISOString()
  const o = { autosave: false, createdAt: now, updatedAt: now, versionData: doc as never, req }
  if (id === null) await db.createGlobalVersion({ globalSlug: slug, ...o })
  else await db.createVersion({ collectionSlug: slug, parent: id, ...o })
}

const fail = (message: string) => new APIError(`${message} Er is niets opgeslagen.`, 400)

// beforeOperation-hook (global of collection). Werkt één keer per MCP-aanroep: bewerkingen die
// daaruit volgen (een redirect, onderliggende pagina's) en de admin merken er niets van.
export const mcpGuard = async ({
  args,
  collection,
  global,
  operation,
  req,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  args?: any
  collection?: Entity
  global?: Entity
  operation: string
  req: PayloadRequest
}) => {
  const call = req.context?.mcp as Call | undefined
  if (!call || call.used || !args?.data || !['create', 'update'].includes(operation)) return args
  call.used = true
  // Met select slaat Payload ook de versie onvolledig op, en die is de basis van de volgende update.
  delete args.select
  const entity = (global ?? collection)!
  const names = fieldsOf(entity.fields).map((f) => f.name)
  const unknown = call.clear
    ? []
    : Object.keys(call.args).filter((k) => !names.includes(k) && !CONTROL.includes(k))
  if (unknown.length)
    throw fail(`Onbekend veld: ${unknown.join(', ')}. Bestaande velden: ${names.join(', ')}.`)

  const notes: Notes = { errors: [], changes: [] }
  const stop = () => {
    if (notes.errors.length)
      throw fail(
        `${notes.errors.join(' ')} Laat velden weg die je niet wilt wijzigen; echt leegmaken of een rij verwijderen kan met clearFields.`,
      )
  }
  if (operation === 'create') {
    args.data = merge(entity.fields, {}, args.data, notes)
    stop()
    return args
  }
  call.report = notes.changes

  if (collection && args.id == null)
    throw fail(
      'Meerdere documenten tegelijk wijzigen (where) kan niet via MCP. Zoek ze op en wijzig ze één voor één met id.',
    )
  if (
    typeof args.id === 'string' &&
    /^\d+$/.test(args.id) &&
    req.payload.db.defaultIDType === 'number'
  )
    args.id = Number(args.id)
  if (req.locale === 'all') throw fail('Wijzig één taal per keer: geef een locale mee, niet "all".')

  // Basis = de live inhoud, niet de laatste versie (die kan achterlopen). fallbackLocale uit:
  // anders komt een ontbrekende vertaling als tekst in de hoofdtaal terug en slaan we die op.
  const read = async (draft: boolean) => {
    const o = {
      depth: 0,
      draft,
      overrideAccess: false,
      req,
      fallbackLocale: false as unknown as null,
    } as const
    return (await (global
      ? req.payload.findGlobal({ slug: global.slug as never, ...o })
      : req.payload.findByID({
          collection: collection!.slug as never,
          id: args.id,
          disableErrors: true,
          ...o,
        }))) as Obj | null
  }
  const live = await read(false)
  if (!live) return args // Payload meldt zelf "Not Found"
  const hasDrafts = isObj(entity.versions) && Boolean(entity.versions.drafts)
  const latest = hasDrafts ? await read(true) : null // het concept, als dat nieuwer is dan live
  // Ook voor de bewerking zelf: Payload vult ontbrekende rijvelden anders alsnog in de hoofdtaal.
  if (req.payload.config?.localization) req.fallbackLocale = false as never

  const status = args.data._status
  const onlyStatus = !call.clear && status !== undefined && Object.keys(args.data).length === 1
  // "_status: draft" op een pagina schreef de tekst wél live. Bedoeld is: als concept opslaan.
  // Alleen { _status: 'draft' } op een document = offline halen; dat blijft zo.
  if (hasDrafts && status === 'draft' && (global || !onlyStatus)) args.draft = true
  const openDraft =
    latest?._status === 'draft' && !same(latest.updatedAt, live.updatedAt) ? latest : null
  // Verder bouwen op het concept als dat de bedoeling is: nog een conceptwijziging, het concept
  // publiceren ({ _status: 'published' }), of een document dat nog niet live staat.
  const onDraft =
    args.draft ||
    (onlyStatus && status === 'published') ||
    (collection && live._status !== 'published')
  const base = openDraft && onDraft ? openDraft : live
  if (openDraft && !onDraft)
    call.warning = 'Let op: er staat nog een nieuwer concept open; dat zit niet in deze wijziging.'

  // Twee keer lezen: een id dat verandert hoort bij een standaardrij, niet bij een opgeslagen rij.
  notes.stored = new Set(rowIds(await read(base !== live)))
  let data = merge(entity.fields, base, args.data, notes)
  for (const path of call.clear ?? []) data = clear(entity.fields, data, path, notes)
  stop()
  if (hasDrafts && base === live && req.payload.config?.localization)
    await syncOtherLocales(entity, global ? null : args.id, req)
  // Een live document blijft live. Payload neemt anders de status van het concept over en haalt
  // de pagina offline. Voor globals doet publishUnlessDraft dit.
  if (
    collection &&
    hasDrafts &&
    !args.draft &&
    status === undefined &&
    live._status === 'published'
  )
    data._status = 'published'
  if (onlyStatus) notes.changes.push(status === 'published' ? '_status (gepubliceerd)' : '_status')
  args.data = data
  return args
}

// ── antwoord, endpoint, tool ────────────────────────────────────────────────
type Response_ = { content: { text: string; type: string }[]; isError?: boolean }

// overrideResponse voor elke tool. De plugin meldt een mislukte wijziging als gewoon antwoord;
// met isError ziet Claude dat het fout ging. Bij succes: wat er veranderd is.
export const mcpResponse = (response: Response_, doc: Obj, req: PayloadRequest): Response_ => {
  const text = response.content[0]?.text ?? ''
  if (/^(Error|❌)/.test(text)) {
    const safe = text.includes('Failed query')
      ? 'Error: de database weigert deze wijziging. Meestal bestaat een id (foto, pagina of rij) niet. Er is niets opgeslagen.'
      : text
    return { content: [{ type: 'text', text: safe }], isError: true }
  }
  const { report, warning } = (req.context?.mcp as Call | undefined) ?? {}
  if (!report) return response
  const where =
    doc?._status === 'draft'
      ? ' Opgeslagen als concept, niet live.'
      : doc?._status === 'published'
        ? ' Staat live.'
        : ''
  const what = report.length
    ? `Gewijzigd: ${report.join(', ')}.`
    : 'Geen verschil met wat er al stond.'
  return {
    ...response,
    content: [
      { type: 'text', text: [what + where, warning].filter(Boolean).join(' ') },
      ...response.content,
    ],
  }
}

// ponytail: één wachtrij per server-proces. Draait een site op meerdere replica's, gebruik dan
// een Postgres advisory lock.
let queue: Promise<unknown> = Promise.resolve()

// Plugin na mcpPlugin (order 10): Claude stuurt vaak meerdere wijzigingen tegelijk. Die lezen
// allemaal dezelfde beginstand, en dan wint alleen de laatste. Daarom één voor één.
export const guardMcpEndpoint = Object.assign(
  (config: Config): Config => ({
    ...config,
    endpoints: (config.endpoints || []).map((e) =>
      e.path !== '/mcp' || e.method !== 'post'
        ? e
        : {
            ...e,
            handler: async (req: PayloadRequest) => {
              const raw = await req.text!()
              Object.defineProperty(req, 'body', { value: raw, configurable: true })
              let rpc:
                | { method?: string; params?: { name?: string; arguments?: Obj } }
                | unknown[]
                | null = null
              try {
                rpc = JSON.parse(raw)
              } catch {} // de plugin meldt zelf dat het geen JSON is
              if (Array.isArray(rpc))
                return Response.json(
                  {
                    jsonrpc: '2.0',
                    id: null,
                    error: { code: -32600, message: 'Stuur één aanroep per verzoek.' },
                  },
                  { status: 400 },
                )
              if (rpc?.method !== 'tools/call' || rpc.params?.name?.startsWith('find'))
                return e.handler(req)
              const call: Call = { args: rpc.params?.arguments ?? {} }
              req.context = { ...req.context, mcp: call }
              const before = queue
              const run = (async () => {
                // Een vastgelopen wijziging mag de rest niet blijvend blokkeren.
                await Promise.race([before, new Promise((r) => setTimeout(r, 30_000).unref())])
                const res = await e.handler(req)
                // De tool draait door terwijl het antwoord streamt: pas klaar als alles binnen is.
                return new Response(await res.text(), { status: res.status, headers: res.headers })
              })()
              queue = run.catch(() => {})
              return run
            },
          },
    ),
  }),
  { order: 11 },
)

export const MCP_INSTRUCTIONS = `Je bewerkt de live website van een klant. Regels:
- Lees eerst met find…, wijzig daarna met update…. Stuur alleen de velden mee die je wilt wijzigen; laat de rest weg (geen null, "" of []).
- Een update maakt nooit iets leeg. Leegmaken of een rij verwijderen kan alleen met clearFields, en alleen als de gebruiker daarom vraagt.
- Lijsten (faq, producten, …): stuur alle rijen mee, elke bestaande rij met zijn id. Een rij zonder id is nieuw. Velden die je in een bestaande rij weglaat blijven staan.
- richText: stuur de hele tekst (root). Tekst staat in text-nodes binnen paragraph, heading (tag h2-h4, geen niveau overslaan) of listitem.
- Zonder draft staat een wijziging direct live. Met draft: true wordt het een concept; publiceren doe je met alleen { _status: "published" }.
- Controleer na elke wijziging de regel "Gewijzigd: …" in het antwoord. Bij een fout is er niets opgeslagen.`

export const clearFieldsTool = (globals: string[], collections: string[]) => ({
  name: 'clearFields',
  description:
    'Maak velden leeg of verwijder rijen uit een lijst. Alleen gebruiken als de gebruiker vraagt iets te verwijderen. ' +
    'Paden: "heroSubtitle", "seo.title", "faq" (hele lijst), "faq.<rij-id>" (één rij), "faq.<rij-id>.foto".',
  parameters: {
    slug: z
      .enum([...globals, ...collections] as [string, ...string[]])
      .describe('De pagina of collectie'),
    id: z
      .union([z.string(), z.number()])
      .optional()
      .describe('Id van het document (alleen bij een collectie)'),
    fields: z.array(z.string()).min(1).describe('Paden van de velden of rijen'),
    draft: z.boolean().optional().describe('true = als concept opslaan'),
    locale: z.string().optional().describe('Taal, op een meertalige site'),
  },
  handler: async (args: Obj, req: PayloadRequest) => {
    const { slug, id, fields, draft, locale } = args as {
      slug: string
      id?: string | number
      fields: string[]
      draft?: boolean
      locale?: string
    }
    const call = req.context.mcp as Call
    call.clear = fields
    try {
      const o = {
        data: {},
        depth: 0,
        draft: Boolean(draft),
        overrideAccess: false,
        req,
        user: req.user,
        ...(locale && { locale }),
      }
      if (collections.includes(slug) && id === undefined)
        throw fail('Geef het id van het document mee.')
      const doc = (await (globals.includes(slug)
        ? req.payload.updateGlobal({ slug, ...o } as never)
        : req.payload.update({ collection: slug, id, ...o } as never))) as Obj
      return mcpResponse(
        { content: [{ type: 'text', text: `\`\`\`json\n${JSON.stringify(doc)}\n\`\`\`` }] },
        doc,
        req,
      ) as never
    } catch (error) {
      return mcpResponse(
        {
          content: [
            { type: 'text', text: `Error: ${error instanceof Error ? error.message : 'onbekend'}` },
          ],
        },
        {},
        req,
      ) as never
    }
  },
})
