import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// SEO-tab op elke content-global (payload.config.ts voegt seoFields toe als een pagina hem
// nog niet heeft). Content-globals verschillen per site, dus generiek: een template-migratie
// mag geen site-tabellen bij naam noemen (docs/MAINTAINING.md).
// Global = tabel T met versietabel _T_v zonder parent_id; core-globals (settings, company)
// niet. Al een seo-groep (seo_title in T of T_locales)? Dan overslaan. Idempotent.

const loop = (body: string) => `
  DO $$
  DECLARE g text; v text;
  BEGIN
    FOR g IN
      SELECT substr(vt.table_name, 2, length(vt.table_name) - 3)
      FROM information_schema.tables vt
      WHERE vt.table_schema = 'public' AND vt.table_name ~ '^_.+_v$'
        AND substr(vt.table_name, 2, length(vt.table_name) - 3) NOT IN ('settings', 'company')
        AND to_regclass('public.' || quote_ident(substr(vt.table_name, 2, length(vt.table_name) - 3))) IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM information_schema.columns pc
          WHERE pc.table_schema = 'public' AND pc.table_name = vt.table_name AND pc.column_name = 'parent_id')
    LOOP
      v := '_' || g || '_v';
      ${body}
    END LOOP;
  END $$;`

// Indexnaam zoals Payload hem maakt (buildIndexName): langer dan 60 tekens → basis afkappen
// op 56 en dan pas _idx. Postgres zelf kapt pas op 63 af, en anders: dan ziet schema:check drift.
const idx = (base: string) => `CASE WHEN length(${base}) > 56 THEN left(${base}, 56) ELSE ${base} END || '_idx'`

const has = (table: string, column: string) =>
  `EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ${table} AND column_name = '${column}')`

const COLS = `"seo_title" varchar, "seo_description" varchar, "seo_focus_keyword" varchar, "seo_canonical" varchar, "seo_noindex" boolean, "seo_nofollow" boolean, "seo_exclude_from_sitemap" boolean, "seo_og_title" varchar, "seo_og_description" varchar, "seo_image_id" integer, "seo_json_ld" jsonb, "seo_page_code" varchar`
const add = (prefix: string) =>
  COLS.split(', ')
    .map((c) => `ADD COLUMN ${c.replace('"seo_', `"${prefix}seo_`)}`)
    .join(', ')
const drop = (prefix: string) =>
  COLS.split(', ')
    .map((c) => `DROP COLUMN IF EXISTS ${c.split(' ')[0].replace('"seo_', `"${prefix}seo_`)}`)
    .join(', ')

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(
    sql.raw(
      loop(`
      IF NOT ${has('g', 'seo_title')} AND NOT ${has("g || '_locales'", 'seo_title')} THEN
        EXECUTE format('ALTER TABLE %I ${add('')}', g);
        EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action', g, g || '_seo_image_id_media_id_fk');
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("seo_image_id")', ${idx("g || '_seo_seo_image'")}, g);
      END IF;
      IF NOT ${has('v', 'version_seo_title')} AND NOT ${has("v || '_locales'", 'version_seo_title')} THEN
        EXECUTE format('ALTER TABLE %I ${add('version_')}', v);
        EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action', v, v || '_version_seo_image_id_media_id_fk');
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("version_seo_image_id")', ${idx("v || '_version_seo_version_seo_image'")}, v);
      END IF;`),
    ),
  )
}

// Haalt de SEO-kolommen van ALLE content-globals weg, ook als een pagina ze al vóór deze
// migratie had (eigen seoFields). Alleen gebruiken op een database zonder ingevulde SEO-velden.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(
    sql.raw(
      loop(`
      EXECUTE format('ALTER TABLE %I ${drop('')}', g);
      EXECUTE format('ALTER TABLE %I ${drop('version_')}', v);`),
    ),
  )
}
