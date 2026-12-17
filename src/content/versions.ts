import {
  flattenTopLevelFields,
  type CollectionSlug,
  type Field,
  type GlobalSlug,
  type GlobalBeforeOperationHook,
  type PayloadRequest,
} from 'payload'

// Wie wat wanneer (SEO-eis 1.10): elke versie bewaart wie hem opsloeg. Het tijdstip staat al in
// elke versie (updatedAt); dit veld voegt de persoon toe. Leeg = systeem (seed, script).
export const updatedByField: Field = {
  name: 'updatedBy',
  type: 'relationship',
  relationTo: 'users',
  label: 'Laatst aangepast door',
  admin: { readOnly: true, position: 'sidebar' },
}

// beforeChange-hook (global of collection): vult updatedBy met de ingelogde gebruiker. Via MCP is
// req.user de gebruiker van wie de API-key is (_strategy 'mcp-api-key'), dus ook dan een naam.
export const stampUpdatedBy = ({
  data,
  req,
}: {
  data: Record<string, unknown>
  req: PayloadRequest
}) => {
  data.updatedBy = req.user?.collection === 'users' ? req.user.id : null
  return data
}

// beforeOperation-hook voor globals met drafts: een update zónder draft = publiceren. Payload
// neemt anders de status van de laatste versie over (vaak 'draft'), waardoor een wijziging via
// MCP of de API wél live staat maar in de admin als concept oogt.
export const publishUnlessDraft: GlobalBeforeOperationHook = ({ args, global, operation }) => {
  if (
    operation === 'update' &&
    global.versions?.drafts &&
    !args.draft &&
    args.data &&
    args.data._status === undefined
  ) {
    args.data = { ...args.data, _status: 'published' }
  }
  return args
}

// beforeOperation-hook (global of collection): een MCP-update stuurt alleen de gewijzigde velden.
// Payload legt die over de LAATSTE VERSIE, niet over de live inhoud die Claude met find* las.
// Loopt die versie achter (inhoud via een migratie, script of ander pad in de hoofdtabel gezet),
// dan springt al het niet-meegestuurde terug naar die oude versie of de code-default: foto's
// leeg, arrays weg, plaatshouders terug. Daarom vullen we bij een MCP-update de niet-gestuurde
// velden aan uit de live inhoud: de update wijzigt dan alleen wat Claude meestuurde.
// Groepen (bv. seo) gaan per subveld: { seo: { title } } laat seo.description staan.
// ponytail: bulk-updates via `where` (geen id) slaan we over; die raken per document een andere basis.
export const mcpPatchOnLive = async ({
  args,
  collection,
  global,
  operation,
  req,
}: {
  args?: any
  collection?: { slug: string; fields: Field[] }
  global?: { slug: string; fields: Field[] }
  operation: string
  req: PayloadRequest
}) => {
  if (
    operation !== 'update' ||
    (req.user as { _strategy?: string } | null)?._strategy !== 'mcp-api-key' ||
    !args.data
  )
    return args
  const read = { depth: 0, draft: false, overrideAccess: false, req } as const
  const live = (
    global
      ? await req.payload.findGlobal({ slug: global.slug as GlobalSlug, ...read })
      : collection && args.id != null
        ? await req.payload.findByID({
            collection: collection.slug as CollectionSlug,
            id: args.id,
            disableErrors: true,
            ...read,
          })
        : null
  ) as Record<string, unknown> | null
  if (!live) return args
  args.data = withLive((global ?? collection)!.fields, live, args.data)
  return args
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

// Wat er gestuurd is wint; ontbreekt een veld, dan de live waarde. Groepen en benoemde tabs per subveld.
// Arrays, richText en uploads gaan in hun geheel: wie ze stuurt, stuurt ze compleet.
const withLive = (fields: Field[], live: Obj, sent: Obj): Obj => {
  const out: Obj = {}
  for (const f of flattenTopLevelFields(fields) as (Field & {
    name?: string
    virtual?: unknown
    fields?: Field[]
  })[]) {
    // _status niet: dat bepalen draft en publishUnlessDraft. Virtuele velden en joins hebben geen kolom.
    if (!f.name || f.name === '_status' || f.name === 'updatedBy' || f.virtual || f.type === 'join')
      continue
    const nested = ['group', 'tab'].includes(f.type) && f.fields // benoemde tab komt terug als type 'tab'
    if (f.name in sent)
      out[f.name] =
        nested && isObj(live[f.name]) && isObj(sent[f.name])
          ? withLive(f.fields!, live[f.name] as Obj, sent[f.name] as Obj)
          : sent[f.name]
    else if (f.name in live) out[f.name] = live[f.name]
  }
  return { ...sent, ...out }
}
