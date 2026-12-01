import { getContent } from '@/content'
import { SITE_URL } from '@/content/seo'
import { robotsTxt } from '@/globals/Settings'

// /robots.txt: alles mag behalve /admin, plus de geblokkeerde AI-bots en extra regels uit
// admin → Instellingen → Robots & AI (SEO-eisen 6.5 en 8.1). Een route i.p.v. robots.ts,
// want die kan geen vrije regels aan. Per request: de instellingen staan in de database.
export const dynamic = 'force-dynamic'

export async function GET() {
  return new Response(robotsTxt(await getContent('settings'), SITE_URL), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
