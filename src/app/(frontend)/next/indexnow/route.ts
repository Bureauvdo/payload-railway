import { indexNowKey } from '@/content/indexnow'

// Sleutelbestand voor IndexNow (src/content/indexnow.ts): bewijst dat de melding van deze site komt.
export const GET = () => new Response(indexNowKey(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
