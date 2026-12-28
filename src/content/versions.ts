import type { Field, GlobalBeforeOperationHook, GlobalBeforeReadHook, PayloadRequest } from 'payload'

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

// beforeRead-hook voor globals met drafts: wie niet is ingelogd krijgt via REST en GraphQL altijd
// de live versie, ook met ?draft=true. De site zelf leest met overrideAccess (getContent), dus
// voorbeeldlink en live preview tonen het concept gewoon.
// Waarom hier: `access.read` ziet niet of er om een concept gevraagd is, en een voorwaarde op
// _status geeft voor een nooit opgeslagen global {} in plaats van de standaardinhoud uit de code.
// In beforeOperation is `draft` al uitgelezen. Een leeg document vult Payload hierna zelf aan.
export const hideDraft: GlobalBeforeReadHook = async ({ doc, global, overrideAccess, req }) => {
  if (overrideAccess || req.user || doc._status === 'published') return doc
  const live = await req.payload.db.findGlobal({
    slug: global.slug,
    locale: req.locale ?? undefined,
    req,
  })
  return live ?? {}
}
