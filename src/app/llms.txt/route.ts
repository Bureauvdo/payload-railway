import sitemap from '@/app/sitemap'
import { getContent } from '@/content'
import { getCompany } from '@/content/company'

// /llms.txt (SEO-eis 8.5, llmstxt.org): naam en omschrijving uit Bedrijfsgegevens, de vrije
// tekst uit admin → Instellingen → llms.txt, en alle pagina's uit de sitemap (zonder
// SITE_URL is die leeg). Per request: de gegevens staan in de database.
export const dynamic = 'force-dynamic'

export async function GET() {
  const [company, settings, pages] = await Promise.all([getCompany(), getContent('settings'), sitemap()])
  const text = [
    `# ${company.name || 'Website'}`,
    company.description && `> ${company.description.replace(/\s*\n\s*/g, ' ')}`,
    settings.llmsTxt?.trim(),
    pages.length && `## Pagina's\n\n${pages.map((p) => `- [${new URL(p.url).pathname}](${p.url})`).join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n')
  return new Response(text + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
