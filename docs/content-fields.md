# Creating a new page & connecting it to Payload

This guide describes how to build a page in Next.js and let the text/images be managed in
Payload — without your colleagues touching code.

## The idea in one sentence

**You** build the page (the route and the layout) in Next.js. **Payload** only supplies the
filled-in values. `getContent('<name>')` connects the two.

The order of fields in Payload only determines the admin form — on the site you put each
field wherever you want.

---

## Fastest way: the wizard

```bash
npm run new:page
```

Walks you step by step through creating a page (slug, label, URL, and fields one by one)
and then does **all 4 steps below automatically**. All that's left is filling in the
content at `/admin`.

Prefer it direct, without questions:

```bash
npm run new:page -- contact --route contact --label "Contact page"
```

The rest of this document explains what the wizard does under the hood — useful if you
want to change or understand something.

## How it fits together — the chain

Every editable page consists of **two files** that are tied together by a registry and the
type generator:

```
1.  src/content/<name>.ts          ← define the fields (a "content group")
        │
        │  import + add to the list
        ▼
2.  src/content/globals.ts         ← register the group  ← WITHOUT THIS IT DOES NOT EXIST
        │
        │  payload.config.ts reads contentGlobals automatically (nothing to change)
        ▼
3.  npm run generate:types         ← makes getContent('<name>') typed
        │
        ▼
4.  src/app/(frontend)/<path>/page.tsx   ← your route: getContent('<name>') → fields
```

> **Important:** steps 1 to 3 always belong together. If you skip registering (step 2)
> or `generate:types` (step 3), Payload doesn't know the page and nothing works. This is
> the most common mistake — see [Common mistakes](#common-mistakes).

**Two names you must keep apart:**

- The **`slug`** in the content group (e.g. `'news'`) → this is what you use in `getContent('news')`.
- The **route path** (the folder name under `(frontend)/`) → this determines the URL.

They may differ: folder `nieuws/` with `getContent('news')` gives URL `/nieuws`.

---

## Checklist — always these steps

- [ ] **1.** Created `src/content/<name>.ts` with the fields.
- [ ] **2.** Imported + added to `contentGlobals` in `src/content/globals.ts`.
- [ ] **3.** Ran `npm run generate:types`.
- [ ] **4.** Created the route: `src/app/(frontend)/<path>/page.tsx` that calls `getContent('<name>')`.
- [ ] **5.** Migration: `npm run migrate:create -- <name>` + `npm run migrate` (the schema goes through migrations, not push).

---

## Step by step — example: a contact page

### Step 1 — Define the fields

Create `src/content/contact.ts`:

```ts
import type { GlobalConfig } from 'payload'

export const contact = {
  slug: 'contact',
  label: 'Contact page',
  access: { read: () => true }, // publicly readable (drafts stay private)
  admin: { group: 'Content' }, // puts it under "Content" in the admin sidebar
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'intro', type: 'richText' },
    { name: 'email', type: 'text' },
    { name: 'phone', type: 'text' },
  ],
} satisfies GlobalConfig
```

> Use `satisfies GlobalConfig` (not `: GlobalConfig`). TypeScript then checks the shape
> and the `slug` keeps its exact type, so `getContent('contact')` is correct.

### Step 2 — Register

In `src/content/globals.ts`:

```ts
import { home } from './home'
import { about } from './about'
import { news } from './news'
import { contact } from './contact' // ← new

export const contentGlobals = [home, about, news, contact] // ← add
```

You don't need to touch `payload.config.ts` — it reads `contentGlobals` automatically.

### Step 3 — Generate types

```bash
npm run generate:types
```

Now `getContent('contact')` is typed and returns `{ title, intro, email, phone }`.

### Step 4 — Build the route

Create `src/app/(frontend)/contact/page.tsx`. You decide the layout:

```tsx
import { getContent, Rich } from '@/content'

export default async function ContactPage() {
  const c = await getContent('contact')
  return (
    <article>
      <h1>{c.title}</h1>
      <Rich field={c.intro} />
      {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
      {c.phone && <p>{c.phone}</p>}
    </article>
  )
}
```

### Step 5 — Generate and apply the migration

The schema is **no longer** pushed automatically (`push: false`) — you record the new
table/columns in a migration, locally and for production:

```bash
npm run migrate:create -- add_contact   # migration against your Postgres schema
npm run migrate                          # apply to your local database
```

Then start `npm run dev`, open **/admin → Content → Contact page**, fill it in, and visit
`/contact`. Commit `src/migrations/` along with it so production gets the same table.

---

## Field types you can offer

Each field is an object in the `fields` array. Below, per type: what it is, what your
colleague sees, and a concrete example to copy:

| Type | Used for / what your colleague sees | Example |
|------|--------------------------------|-----------|
| `text` | short text (heading, label) → input field | `{ name: 'title', type: 'text', required: true }` |
| `textarea` | longer plain text → text area | `{ name: 'summary', type: 'textarea' }` |
| `richText` | formatted text (bold, links, lists) → editor | `{ name: 'body', type: 'richText' }` |
| `number` | numbers → numeric field | `{ name: 'price', type: 'number' }` |
| `checkbox` | on/off → checkbox | `{ name: 'featured', type: 'checkbox' }` |
| `select` | choice from options → dropdown | `{ name: 'status', type: 'select', options: ['concept', 'live'] }` |
| `date` | date → date picker | `{ name: 'publishedDate', type: 'date' }` |
| `upload` | image/file → upload + media library | `{ name: 'image', type: 'upload', relationTo: 'media' }` |
| `array` | repeatable rows (news, team, FAQ) → "Add row" list | `{ name: 'faq', type: 'array', fields: [ { name: 'question', type: 'text' }, { name: 'answer', type: 'richText' } ] }` |
| `group` | fields together → collapsed section | `{ name: 'seo', type: 'group', fields: [ { name: 'metaTitle', type: 'text' } ] }` |

This is what a `fields` array with a few types looks like together:

```ts
fields: [
  { name: 'title', type: 'text', required: true },
  { name: 'featured', type: 'checkbox' },
  { name: 'status', type: 'select', options: ['concept', 'live'] },
  { name: 'hero', type: 'upload', relationTo: 'media' },
  {
    name: 'faq',
    type: 'array',
    fields: [
      { name: 'question', type: 'text', required: true },
      { name: 'answer', type: 'richText' },
    ],
  },
]
```

Anything Payload supports works; these are the most used.

## Reading fields in your page

The helpers all come from `@/content` ([`src/content/index.tsx`](../src/content/index.tsx)):

| Field type | How to read it |
|----------|--------------------|
| `text`, `textarea`, `number`, `select`, `checkbox`, `date` | `{c.fieldName}` |
| `richText` | `<Rich field={c.fieldName} />` |
| `upload` (image) | `<Img field={c.fieldName} />` — accepts `width`, `height`, `className`, `priority`, `alt` |
| `array` (repeater) | `c.fieldName?.map((row) => ...)` — use `key={row.id}` |
| `group` | `c.groupName.subfield` |

`getContent()` fetches images in full automatically (`depth: 2`), so `<Img>` works
directly without an extra query.

---

## Repeatable content (repeater)

`array` gives your colleagues a list they add rows to. Example — a news list (see the
real [`news.ts`](../src/content/news.ts)):

```ts
{
  name: 'articles',
  type: 'array',
  fields: [
    { name: 'headline', type: 'text', required: true },
    { name: 'content', type: 'richText' },
    { name: 'image', type: 'upload', relationTo: 'media' },
    { name: 'publishedDate', type: 'date' },
  ],
}
```

```tsx
{c.articles?.map((article) => (
  <section key={article.id}>
    <h2>{article.headline}</h2>
    {article.publishedDate && (
      <time dateTime={article.publishedDate}>
        {new Date(article.publishedDate).toLocaleDateString('nl-NL')}
      </time>
    )}
    <Img field={article.image} />
    <Rich field={article.content} />
  </section>
))}
```

## Shared content (menu, footer)

Content that comes back on every page goes into one group, which you read in your layout:

1. Create `src/content/site.ts` with e.g. `navItems` (array) and `footerText`.
2. Register it in `globals.ts`.
3. In `src/app/(frontend)/layout.tsx`: `const site = await getContent('site')` and render
   the menu/footer around the page.

---

## Common mistakes

| Symptom | Cause | Fix |
|----------|---------|-----------|
| Page not in the admin; `getContent('x')` gives a TS error or crashes | Group **not registered** in `globals.ts` (forgot step 2) | Add it to `contentGlobals`, then `npm run generate:types` |
| `getContent('x')` doesn't exist / fields not typed | `npm run generate:types` not run after a change | Run `npm run generate:types` |
| A strange value shows up, such as a date timestamp | You're rendering a system field like `c.createdAt` instead of your own field | Use your own field name, e.g. `{c.title}` |
| Image stays empty | Field not filled in yet in `/admin`, or no `relationTo: 'media'` | Fill it in in the admin / check the field |
| `Cannot import ... server-only` or client error | `@/content` imported in a client component | Use `@/content` only in server components (no `'use client'`) |
| New field/page not in the database (`column … does not exist`) | Migration not generated/applied (no more dev push) | `npm run migrate:create -- <name>` → `npm run migrate`. See [DEVELOPING.md](DEVELOPING.md) |
| `migrate:create` asks to delete a column/table (DATA LOSS prompt) | Global **removed or renamed** | Press **N** unless you really may lose that data; check your field definition. See [DEVELOPING.md](DEVELOPING.md) |

---

## Existing examples to copy from

| File | Shows |
|---------|-----------|
| [`src/content/home.ts`](../src/content/home.ts) | the simplest form (plain text + image) |
| [`src/content/about.ts`](../src/content/about.ts) | an `array` repeater (team) |
| [`src/content/news.ts`](../src/content/news.ts) | a list with heading, date and image per row |

And the matching routes under [`src/app/(frontend)/`](../src/app/(frontend)/).
