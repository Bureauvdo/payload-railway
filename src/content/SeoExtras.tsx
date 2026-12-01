import { isLiveHost } from './consent'
import type { Seo } from './seo'

// JSON veilig in een <script>: `<` als <, zodat `</script>` in de data de tag niet sluit.
export const jsonLdHtml = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')

// Per-pagina extra's uit de SEO-velden. Zet in de route-JSX: <SeoExtras seo={c.seo} />
//  - jsonLd: extra structured data (eis 4.13), altijd.
//  - pageCode: extra code alleen op deze pagina (eis 9.5), alleen op het live domein (9.8).
// ponytail: scripts in pageCode draaien alleen bij een volledige paginalaad (de browser
// parset de server-HTML); na client-side navigatie zet React ze als innerHTML en draaien
// ze niet. Prima voor een bedankpagina na een formulier-redirect; moet het altijd vuren,
// zet het dan in GTM.
export async function SeoExtras({ seo }: { seo?: Seo }) {
  const code = seo?.pageCode?.trim() && (await isLiveHost()) ? seo.pageCode : null
  return (
    <>
      {seo?.jsonLd != null && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(seo.jsonLd) }} />
      )}
      {code && <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: code }} />}
    </>
  )
}
