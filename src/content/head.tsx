import { draftMode, headers } from 'next/headers'
import React from 'react'

import { RefreshOnSave } from '@/components/admin/preview/RefreshOnSave'

import { OrganizationJsonLd } from './company'
import { isLiveHost, Usercentrics } from './consent'
import { getContent } from './index'
import { siteUrl } from './seo'
import { Tracking } from './tracking'

// Google Consent Mode v2: alles `denied` tot Usercentrics de keuze van de bezoeker pusht
// (gtag('consent','update',…)). wait_for_update geeft de async geladen banner de tijd
// die update te sturen voordat tags vuren (waarde volgens de Usercentrics-docs).
const CONSENT_DEFAULT = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:2000});`

// Standaard GTM-snippet. Het ID belandt in een inline script: alleen een geldig GTM-ID komt erdoor.
const gtmSnippet = (id: string) =>
  `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${id}');`

// Extra code uit de admin (eis 9.6) als losse HTML in <head> of onderaan <body>. React kan
// geen kale HTML renderen; createContextualFragment voert de <script>s erin wél uit (innerHTML
// niet). Body-code wacht op de <body>, zo hoeft de site-specifieke layout niet te veranderen.
// `<` escapen zodat een </script> in de code het inline script niet afbreekt.
const inject = (html: string, where: 'head' | 'body') => {
  const add = `document.${where}.append(document.createRange().createContextualFragment(${JSON.stringify(html).replace(/</g, '\\u003c')}))`
  return where === 'head' ? add : `document.addEventListener('DOMContentLoaded',function(){${add}})`
}

// og:url = het schone pad op het live domein, net als de canonical (geen query: UTM's en
// klik-ID's tellen niet). Het pad komt van de proxy (x-path).
async function OgUrl() {
  const path = (await headers()).get('x-path')
  return path ? <meta property="og:url" content={new URL(path, siteUrl).href} /> : null
}

// Vaste plek voor alles in <head> dat van de template komt. De frontend-layout is
// site-specifiek; daar staat alleen <head><SiteHead /></head>. Nieuwe head-code komt hier,
// nooit direct in de layout, zodat ze zonder conflict via `fleet sync` bij elke site landt.
//
// Overal: Organization/LocalBusiness-JSON-LD uit Bedrijfsgegevens (eis 7.2).
// Alleen op het live domein (SITE_URL, eis 9.8), waarden uit admin → Instellingen:
//   1. verificatie-meta's van Google Search Console en Meta (9.3, 9.4)
//   2. Consent Mode v2-default (`denied`), als GTM of Usercentrics aan staat (9.2)
//   3. Usercentrics (of env USERCENTRICS_ID), pusht de consent-update
//   4. Google Tag Manager (of env GTM_ID) (9.1)
//   5. extra head- en body-code (9.6)
//   6. <Tracking />: page_view per route en UTM's/klik-ID's bewaren (9.9, 9.13)
// Zie docs/SEO.md.
export async function SiteHead() {
  return (
    <>
      <OgUrl />
      <SiteHeadInner />
    </>
  )
}

async function SiteHeadInner() {
  // Voorbeeld (draft mode): live preview ververst bij elke autosave; geen tracking, zodat
  // het bekijken van concepten de cijfers niet vervuilt.
  if ((await draftMode()).isEnabled) {
    return (
      <>
        <RefreshOnSave />
        <OrganizationJsonLd />
      </>
    )
  }
  if (!(await isLiveHost())) return <OrganizationJsonLd />

  const s = await getContent('settings')
  const gtmId = (s.gtmId || process.env.GTM_ID)?.trim()
  const gtm = gtmId && /^GTM-[A-Z0-9]+$/.test(gtmId) ? gtmId : null
  const uc = s.usercentricsId || process.env.USERCENTRICS_ID

  return (
    <>
      {s.googleVerification && <meta name="google-site-verification" content={s.googleVerification} />}
      {s.metaVerification && <meta name="facebook-domain-verification" content={s.metaVerification} />}
      {(gtm || uc) && <script id="consent-default" dangerouslySetInnerHTML={{ __html: CONSENT_DEFAULT }} />}
      <Usercentrics id={uc} />
      {gtm && <script id="gtm" dangerouslySetInnerHTML={{ __html: gtmSnippet(gtm) }} />}
      {s.headCode && <script id="head-code" dangerouslySetInnerHTML={{ __html: inject(s.headCode, 'head') }} />}
      {s.bodyCode && <script id="body-code" dangerouslySetInnerHTML={{ __html: inject(s.bodyCode, 'body') }} />}
      <Tracking />
      <OrganizationJsonLd />
    </>
  )
}
