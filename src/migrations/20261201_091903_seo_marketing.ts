import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// SEO & marketing (core): SEO-pagina's, redirects, 404-meldingen, import/export, instellingen,
// bedrijfsgegevens, media-uitbreidingen, jobs (inplannen) en concepten op alle globals.
// Core-tabellen staan er letterlijk in; de site-content-globals (per site anders) worden in het
// DO-blok onderaan generiek opgezocht. down() draait alleen het core-deel terug.

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_seo_pages_layout" AS ENUM('template', 'custom');
  CREATE TYPE "public"."enum_seo_pages_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__seo_pages_v_version_layout" AS ENUM('template', 'custom');
  CREATE TYPE "public"."enum__seo_pages_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_redirects_type" AS ENUM('301', '302', '410');
  CREATE TYPE "public"."enum_redirects_to_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_exports_format" AS ENUM('csv', 'json');
  CREATE TYPE "public"."enum_exports_sort_order" AS ENUM('asc', 'desc');
  CREATE TYPE "public"."enum_exports_drafts" AS ENUM('yes', 'no');
  CREATE TYPE "public"."enum_imports_import_mode" AS ENUM('create', 'update', 'upsert');
  CREATE TYPE "public"."enum_imports_status" AS ENUM('pending', 'completed', 'partial', 'failed');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'createCollectionExport', 'createCollectionImport', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'createCollectionExport', 'createCollectionImport', 'schedulePublish');
  CREATE TYPE "public"."enum_payload_folders_folder_type" AS ENUM('media');
  CREATE TYPE "public"."enum_settings_blocked_bots" AS ENUM('OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User', 'Bingbot', 'GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot', 'Applebot-Extended');
  CREATE TYPE "public"."enum_settings_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__settings_v_version_blocked_bots" AS ENUM('OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User', 'Bingbot', 'GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot', 'Applebot-Extended');
  CREATE TYPE "public"."enum__settings_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_company_opening_hours_days" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');
  CREATE TYPE "public"."enum_company_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__company_v_version_opening_hours_days" AS ENUM('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday');
  CREATE TYPE "public"."enum__company_v_version_status" AS ENUM('draft', 'published');
  CREATE TABLE "seo_pages_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar
  );
  
  CREATE TABLE "seo_pages_breadcrumbs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"doc_id" integer,
  	"url" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "seo_pages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"h1" varchar,
  	"layout" "enum_seo_pages_layout" DEFAULT 'template',
  	"short_answer" varchar,
  	"body" jsonb,
  	"custom_html" varchar,
  	"custom_css" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"seo_focus_keyword" varchar,
  	"seo_canonical" varchar,
  	"seo_noindex" boolean,
  	"seo_nofollow" boolean,
  	"seo_exclude_from_sitemap" boolean,
  	"seo_og_title" varchar,
  	"seo_og_description" varchar,
  	"seo_image_id" integer,
  	"seo_json_ld" jsonb,
  	"seo_page_code" varchar,
  	"slug" varchar,
  	"parent_id" integer,
  	"path" varchar,
  	"offline_at" timestamp(3) with time zone,
  	"updated_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_seo_pages_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "seo_pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "_seo_pages_v_version_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_seo_pages_v_version_breadcrumbs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"doc_id" integer,
  	"url" varchar,
  	"label" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_seo_pages_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_h1" varchar,
  	"version_layout" "enum__seo_pages_v_version_layout" DEFAULT 'template',
  	"version_short_answer" varchar,
  	"version_body" jsonb,
  	"version_custom_html" varchar,
  	"version_custom_css" varchar,
  	"version_seo_title" varchar,
  	"version_seo_description" varchar,
  	"version_seo_focus_keyword" varchar,
  	"version_seo_canonical" varchar,
  	"version_seo_noindex" boolean,
  	"version_seo_nofollow" boolean,
  	"version_seo_exclude_from_sitemap" boolean,
  	"version_seo_og_title" varchar,
  	"version_seo_og_description" varchar,
  	"version_seo_image_id" integer,
  	"version_seo_json_ld" jsonb,
  	"version_seo_page_code" varchar,
  	"version_slug" varchar,
  	"version_parent_id" integer,
  	"version_path" varchar,
  	"version_offline_at" timestamp(3) with time zone,
  	"version_updated_by_id" integer,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__seo_pages_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_seo_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer
  );
  
  CREATE TABLE "not_found_urls" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"path" varchar NOT NULL,
  	"hits" numeric DEFAULT 0,
  	"last_seen" timestamp(3) with time zone,
  	"redirect_to" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "redirects" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"from" varchar NOT NULL,
  	"type" "enum_redirects_type" DEFAULT '301' NOT NULL,
  	"to_type" "enum_redirects_to_type" DEFAULT 'custom',
  	"to_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "redirects_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"seo_pages_id" integer
  );
  
  CREATE TABLE "exports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"format" "enum_exports_format" DEFAULT 'csv' NOT NULL,
  	"limit" numeric,
  	"page" numeric DEFAULT 1,
  	"sort" varchar,
  	"sort_order" "enum_exports_sort_order",
  	"drafts" "enum_exports_drafts" DEFAULT 'yes',
  	"collection_slug" varchar DEFAULT 'redirects' NOT NULL,
  	"where" jsonb DEFAULT '{}'::jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "exports_texts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "imports" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"collection_slug" varchar DEFAULT 'redirects' NOT NULL,
  	"import_mode" "enum_imports_import_mode",
  	"match_field" varchar DEFAULT 'id',
  	"status" "enum_imports_status" DEFAULT 'pending',
  	"summary_imported" numeric,
  	"summary_updated" numeric,
  	"summary_total" numeric,
  	"summary_issues" numeric,
  	"summary_issue_details" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_folders_folder_type" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_payload_folders_folder_type",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "payload_folders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"folder_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "settings_blocked_bots" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_settings_blocked_bots",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "settings_not_found_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"url" varchar
  );
  
  CREATE TABLE "settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"gtm_id" varchar,
  	"usercentrics_id" varchar,
  	"google_verification" varchar,
  	"meta_verification" varchar,
  	"head_code" varchar,
  	"body_code" varchar,
  	"robots_extra" varchar,
  	"llms_txt" varchar,
  	"not_found_title" varchar DEFAULT 'Pagina niet gevonden',
  	"not_found_text" varchar DEFAULT 'Deze pagina bestaat niet (meer). Misschien vind je het via een van deze links.',
  	"updated_by_id" integer,
  	"_status" "enum_settings_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_settings_v_version_blocked_bots" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__settings_v_version_blocked_bots",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_settings_v_version_not_found_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"url" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_settings_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_gtm_id" varchar,
  	"version_usercentrics_id" varchar,
  	"version_google_verification" varchar,
  	"version_meta_verification" varchar,
  	"version_head_code" varchar,
  	"version_body_code" varchar,
  	"version_robots_extra" varchar,
  	"version_llms_txt" varchar,
  	"version_not_found_title" varchar DEFAULT 'Pagina niet gevonden',
  	"version_not_found_text" varchar DEFAULT 'Deze pagina bestaat niet (meer). Misschien vind je het via een van deze links.',
  	"version_updated_by_id" integer,
  	"version__status" "enum__settings_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "company_opening_hours_days" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_company_opening_hours_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "company_opening_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"opens" varchar,
  	"closes" varchar
  );
  
  CREATE TABLE "company" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"description" varchar,
  	"logo_id" integer,
  	"address_street" varchar,
  	"address_postal_code" varchar,
  	"address_city" varchar,
  	"address_country" varchar DEFAULT 'NL',
  	"phone" varchar,
  	"email" varchar,
  	"kvk" varchar,
  	"socials_linkedin" varchar,
  	"socials_instagram" varchar,
  	"socials_facebook" varchar,
  	"socials_tiktok" varchar,
  	"socials_youtube" varchar,
  	"updated_by_id" integer,
  	"_status" "enum_company_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_company_v_version_opening_hours_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__company_v_version_opening_hours_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_company_v_version_opening_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"opens" varchar,
  	"closes" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_company_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_name" varchar,
  	"version_description" varchar,
  	"version_logo_id" integer,
  	"version_address_street" varchar,
  	"version_address_postal_code" varchar,
  	"version_address_city" varchar,
  	"version_address_country" varchar DEFAULT 'NL',
  	"version_phone" varchar,
  	"version_email" varchar,
  	"version_kvk" varchar,
  	"version_socials_linkedin" varchar,
  	"version_socials_instagram" varchar,
  	"version_socials_facebook" varchar,
  	"version_socials_tiktok" varchar,
  	"version_socials_youtube" varchar,
  	"version_updated_by_id" integer,
  	"version__status" "enum__company_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  ALTER TABLE "media" ALTER COLUMN "alt" DROP NOT NULL;
  ALTER TABLE "media" ADD COLUMN "decorative" boolean DEFAULT false;
  ALTER TABLE "media" ADD COLUMN "caption" varchar;
  ALTER TABLE "media" ADD COLUMN "folder_id" integer;
  ALTER TABLE "media" ADD COLUMN "sizes_og_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_og_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_og_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_og_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_og_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_og_filename" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "seo_pages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "not_found_urls_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "redirects_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "payload_folders_id" integer;
  ALTER TABLE "seo_pages_faq" ADD CONSTRAINT "seo_pages_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."seo_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seo_pages_breadcrumbs" ADD CONSTRAINT "seo_pages_breadcrumbs_doc_id_seo_pages_id_fk" FOREIGN KEY ("doc_id") REFERENCES "public"."seo_pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seo_pages_breadcrumbs" ADD CONSTRAINT "seo_pages_breadcrumbs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."seo_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seo_pages" ADD CONSTRAINT "seo_pages_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seo_pages" ADD CONSTRAINT "seo_pages_parent_id_seo_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."seo_pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seo_pages" ADD CONSTRAINT "seo_pages_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seo_pages_rels" ADD CONSTRAINT "seo_pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."seo_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seo_pages_rels" ADD CONSTRAINT "seo_pages_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_seo_pages_v_version_faq" ADD CONSTRAINT "_seo_pages_v_version_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_seo_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_seo_pages_v_version_breadcrumbs" ADD CONSTRAINT "_seo_pages_v_version_breadcrumbs_doc_id_seo_pages_id_fk" FOREIGN KEY ("doc_id") REFERENCES "public"."seo_pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_seo_pages_v_version_breadcrumbs" ADD CONSTRAINT "_seo_pages_v_version_breadcrumbs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_seo_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_seo_pages_v" ADD CONSTRAINT "_seo_pages_v_parent_id_seo_pages_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."seo_pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_seo_pages_v" ADD CONSTRAINT "_seo_pages_v_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_seo_pages_v" ADD CONSTRAINT "_seo_pages_v_version_parent_id_seo_pages_id_fk" FOREIGN KEY ("version_parent_id") REFERENCES "public"."seo_pages"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_seo_pages_v" ADD CONSTRAINT "_seo_pages_v_version_updated_by_id_users_id_fk" FOREIGN KEY ("version_updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_seo_pages_v_rels" ADD CONSTRAINT "_seo_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_seo_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_seo_pages_v_rels" ADD CONSTRAINT "_seo_pages_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "redirects_rels" ADD CONSTRAINT "redirects_rels_seo_pages_fk" FOREIGN KEY ("seo_pages_id") REFERENCES "public"."seo_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "exports_texts" ADD CONSTRAINT "exports_texts_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."exports"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_folders_folder_type" ADD CONSTRAINT "payload_folders_folder_type_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_folders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_folders" ADD CONSTRAINT "payload_folders_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "settings_blocked_bots" ADD CONSTRAINT "settings_blocked_bots_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "settings_not_found_links" ADD CONSTRAINT "settings_not_found_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "settings" ADD CONSTRAINT "settings_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_settings_v_version_blocked_bots" ADD CONSTRAINT "_settings_v_version_blocked_bots_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_settings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_settings_v_version_not_found_links" ADD CONSTRAINT "_settings_v_version_not_found_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_settings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_settings_v" ADD CONSTRAINT "_settings_v_version_updated_by_id_users_id_fk" FOREIGN KEY ("version_updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "company_opening_hours_days" ADD CONSTRAINT "company_opening_hours_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."company_opening_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "company_opening_hours" ADD CONSTRAINT "company_opening_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."company"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "company" ADD CONSTRAINT "company_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "company" ADD CONSTRAINT "company_updated_by_id_users_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_company_v_version_opening_hours_days" ADD CONSTRAINT "_company_v_version_opening_hours_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_company_v_version_opening_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_company_v_version_opening_hours" ADD CONSTRAINT "_company_v_version_opening_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_company_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_company_v" ADD CONSTRAINT "_company_v_version_logo_id_media_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_company_v" ADD CONSTRAINT "_company_v_version_updated_by_id_users_id_fk" FOREIGN KEY ("version_updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "seo_pages_faq_order_idx" ON "seo_pages_faq" USING btree ("_order");
  CREATE INDEX "seo_pages_faq_parent_id_idx" ON "seo_pages_faq" USING btree ("_parent_id");
  CREATE INDEX "seo_pages_breadcrumbs_order_idx" ON "seo_pages_breadcrumbs" USING btree ("_order");
  CREATE INDEX "seo_pages_breadcrumbs_parent_id_idx" ON "seo_pages_breadcrumbs" USING btree ("_parent_id");
  CREATE INDEX "seo_pages_breadcrumbs_doc_idx" ON "seo_pages_breadcrumbs" USING btree ("doc_id");
  CREATE INDEX "seo_pages_seo_seo_image_idx" ON "seo_pages" USING btree ("seo_image_id");
  CREATE INDEX "seo_pages_slug_idx" ON "seo_pages" USING btree ("slug");
  CREATE INDEX "seo_pages_parent_idx" ON "seo_pages" USING btree ("parent_id");
  CREATE UNIQUE INDEX "seo_pages_path_idx" ON "seo_pages" USING btree ("path");
  CREATE INDEX "seo_pages_updated_by_idx" ON "seo_pages" USING btree ("updated_by_id");
  CREATE INDEX "seo_pages_updated_at_idx" ON "seo_pages" USING btree ("updated_at");
  CREATE INDEX "seo_pages_created_at_idx" ON "seo_pages" USING btree ("created_at");
  CREATE INDEX "seo_pages__status_idx" ON "seo_pages" USING btree ("_status");
  CREATE INDEX "seo_pages_rels_order_idx" ON "seo_pages_rels" USING btree ("order");
  CREATE INDEX "seo_pages_rels_parent_idx" ON "seo_pages_rels" USING btree ("parent_id");
  CREATE INDEX "seo_pages_rels_path_idx" ON "seo_pages_rels" USING btree ("path");
  CREATE INDEX "seo_pages_rels_media_id_idx" ON "seo_pages_rels" USING btree ("media_id");
  CREATE INDEX "_seo_pages_v_version_faq_order_idx" ON "_seo_pages_v_version_faq" USING btree ("_order");
  CREATE INDEX "_seo_pages_v_version_faq_parent_id_idx" ON "_seo_pages_v_version_faq" USING btree ("_parent_id");
  CREATE INDEX "_seo_pages_v_version_breadcrumbs_order_idx" ON "_seo_pages_v_version_breadcrumbs" USING btree ("_order");
  CREATE INDEX "_seo_pages_v_version_breadcrumbs_parent_id_idx" ON "_seo_pages_v_version_breadcrumbs" USING btree ("_parent_id");
  CREATE INDEX "_seo_pages_v_version_breadcrumbs_doc_idx" ON "_seo_pages_v_version_breadcrumbs" USING btree ("doc_id");
  CREATE INDEX "_seo_pages_v_parent_idx" ON "_seo_pages_v" USING btree ("parent_id");
  CREATE INDEX "_seo_pages_v_version_seo_version_seo_image_idx" ON "_seo_pages_v" USING btree ("version_seo_image_id");
  CREATE INDEX "_seo_pages_v_version_version_slug_idx" ON "_seo_pages_v" USING btree ("version_slug");
  CREATE INDEX "_seo_pages_v_version_version_parent_idx" ON "_seo_pages_v" USING btree ("version_parent_id");
  CREATE INDEX "_seo_pages_v_version_version_path_idx" ON "_seo_pages_v" USING btree ("version_path");
  CREATE INDEX "_seo_pages_v_version_version_updated_by_idx" ON "_seo_pages_v" USING btree ("version_updated_by_id");
  CREATE INDEX "_seo_pages_v_version_version_updated_at_idx" ON "_seo_pages_v" USING btree ("version_updated_at");
  CREATE INDEX "_seo_pages_v_version_version_created_at_idx" ON "_seo_pages_v" USING btree ("version_created_at");
  CREATE INDEX "_seo_pages_v_version_version__status_idx" ON "_seo_pages_v" USING btree ("version__status");
  CREATE INDEX "_seo_pages_v_created_at_idx" ON "_seo_pages_v" USING btree ("created_at");
  CREATE INDEX "_seo_pages_v_updated_at_idx" ON "_seo_pages_v" USING btree ("updated_at");
  CREATE INDEX "_seo_pages_v_latest_idx" ON "_seo_pages_v" USING btree ("latest");
  CREATE INDEX "_seo_pages_v_autosave_idx" ON "_seo_pages_v" USING btree ("autosave");
  CREATE INDEX "_seo_pages_v_rels_order_idx" ON "_seo_pages_v_rels" USING btree ("order");
  CREATE INDEX "_seo_pages_v_rels_parent_idx" ON "_seo_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_seo_pages_v_rels_path_idx" ON "_seo_pages_v_rels" USING btree ("path");
  CREATE INDEX "_seo_pages_v_rels_media_id_idx" ON "_seo_pages_v_rels" USING btree ("media_id");
  CREATE UNIQUE INDEX "not_found_urls_path_idx" ON "not_found_urls" USING btree ("path");
  CREATE INDEX "not_found_urls_updated_at_idx" ON "not_found_urls" USING btree ("updated_at");
  CREATE INDEX "not_found_urls_created_at_idx" ON "not_found_urls" USING btree ("created_at");
  CREATE UNIQUE INDEX "redirects_from_idx" ON "redirects" USING btree ("from");
  CREATE INDEX "redirects_updated_at_idx" ON "redirects" USING btree ("updated_at");
  CREATE INDEX "redirects_created_at_idx" ON "redirects" USING btree ("created_at");
  CREATE INDEX "redirects_rels_order_idx" ON "redirects_rels" USING btree ("order");
  CREATE INDEX "redirects_rels_parent_idx" ON "redirects_rels" USING btree ("parent_id");
  CREATE INDEX "redirects_rels_path_idx" ON "redirects_rels" USING btree ("path");
  CREATE INDEX "redirects_rels_seo_pages_id_idx" ON "redirects_rels" USING btree ("seo_pages_id");
  CREATE INDEX "exports_updated_at_idx" ON "exports" USING btree ("updated_at");
  CREATE INDEX "exports_created_at_idx" ON "exports" USING btree ("created_at");
  CREATE UNIQUE INDEX "exports_filename_idx" ON "exports" USING btree ("filename");
  CREATE INDEX "exports_texts_order_parent" ON "exports_texts" USING btree ("order","parent_id");
  CREATE INDEX "imports_updated_at_idx" ON "imports" USING btree ("updated_at");
  CREATE INDEX "imports_created_at_idx" ON "imports" USING btree ("created_at");
  CREATE UNIQUE INDEX "imports_filename_idx" ON "imports" USING btree ("filename");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_folders_folder_type_order_idx" ON "payload_folders_folder_type" USING btree ("order");
  CREATE INDEX "payload_folders_folder_type_parent_idx" ON "payload_folders_folder_type" USING btree ("parent_id");
  CREATE INDEX "payload_folders_name_idx" ON "payload_folders" USING btree ("name");
  CREATE INDEX "payload_folders_folder_idx" ON "payload_folders" USING btree ("folder_id");
  CREATE INDEX "payload_folders_updated_at_idx" ON "payload_folders" USING btree ("updated_at");
  CREATE INDEX "payload_folders_created_at_idx" ON "payload_folders" USING btree ("created_at");
  CREATE INDEX "settings_blocked_bots_order_idx" ON "settings_blocked_bots" USING btree ("order");
  CREATE INDEX "settings_blocked_bots_parent_idx" ON "settings_blocked_bots" USING btree ("parent_id");
  CREATE INDEX "settings_not_found_links_order_idx" ON "settings_not_found_links" USING btree ("_order");
  CREATE INDEX "settings_not_found_links_parent_id_idx" ON "settings_not_found_links" USING btree ("_parent_id");
  CREATE INDEX "settings_updated_by_idx" ON "settings" USING btree ("updated_by_id");
  CREATE INDEX "settings__status_idx" ON "settings" USING btree ("_status");
  CREATE INDEX "_settings_v_version_blocked_bots_order_idx" ON "_settings_v_version_blocked_bots" USING btree ("order");
  CREATE INDEX "_settings_v_version_blocked_bots_parent_idx" ON "_settings_v_version_blocked_bots" USING btree ("parent_id");
  CREATE INDEX "_settings_v_version_not_found_links_order_idx" ON "_settings_v_version_not_found_links" USING btree ("_order");
  CREATE INDEX "_settings_v_version_not_found_links_parent_id_idx" ON "_settings_v_version_not_found_links" USING btree ("_parent_id");
  CREATE INDEX "_settings_v_version_version_updated_by_idx" ON "_settings_v" USING btree ("version_updated_by_id");
  CREATE INDEX "_settings_v_version_version__status_idx" ON "_settings_v" USING btree ("version__status");
  CREATE INDEX "_settings_v_created_at_idx" ON "_settings_v" USING btree ("created_at");
  CREATE INDEX "_settings_v_updated_at_idx" ON "_settings_v" USING btree ("updated_at");
  CREATE INDEX "_settings_v_latest_idx" ON "_settings_v" USING btree ("latest");
  CREATE INDEX "_settings_v_autosave_idx" ON "_settings_v" USING btree ("autosave");
  CREATE INDEX "company_opening_hours_days_order_idx" ON "company_opening_hours_days" USING btree ("order");
  CREATE INDEX "company_opening_hours_days_parent_idx" ON "company_opening_hours_days" USING btree ("parent_id");
  CREATE INDEX "company_opening_hours_order_idx" ON "company_opening_hours" USING btree ("_order");
  CREATE INDEX "company_opening_hours_parent_id_idx" ON "company_opening_hours" USING btree ("_parent_id");
  CREATE INDEX "company_logo_idx" ON "company" USING btree ("logo_id");
  CREATE INDEX "company_updated_by_idx" ON "company" USING btree ("updated_by_id");
  CREATE INDEX "company__status_idx" ON "company" USING btree ("_status");
  CREATE INDEX "_company_v_version_opening_hours_days_order_idx" ON "_company_v_version_opening_hours_days" USING btree ("order");
  CREATE INDEX "_company_v_version_opening_hours_days_parent_idx" ON "_company_v_version_opening_hours_days" USING btree ("parent_id");
  CREATE INDEX "_company_v_version_opening_hours_order_idx" ON "_company_v_version_opening_hours" USING btree ("_order");
  CREATE INDEX "_company_v_version_opening_hours_parent_id_idx" ON "_company_v_version_opening_hours" USING btree ("_parent_id");
  CREATE INDEX "_company_v_version_version_logo_idx" ON "_company_v" USING btree ("version_logo_id");
  CREATE INDEX "_company_v_version_version_updated_by_idx" ON "_company_v" USING btree ("version_updated_by_id");
  CREATE INDEX "_company_v_version_version__status_idx" ON "_company_v" USING btree ("version__status");
  CREATE INDEX "_company_v_created_at_idx" ON "_company_v" USING btree ("created_at");
  CREATE INDEX "_company_v_updated_at_idx" ON "_company_v" USING btree ("updated_at");
  CREATE INDEX "_company_v_latest_idx" ON "_company_v" USING btree ("latest");
  CREATE INDEX "_company_v_autosave_idx" ON "_company_v" USING btree ("autosave");
  ALTER TABLE "media" ADD CONSTRAINT "media_folder_id_payload_folders_id_fk" FOREIGN KEY ("folder_id") REFERENCES "public"."payload_folders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_seo_pages_fk" FOREIGN KEY ("seo_pages_id") REFERENCES "public"."seo_pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_not_found_urls_fk" FOREIGN KEY ("not_found_urls_id") REFERENCES "public"."not_found_urls"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_redirects_fk" FOREIGN KEY ("redirects_id") REFERENCES "public"."redirects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payload_folders_fk" FOREIGN KEY ("payload_folders_id") REFERENCES "public"."payload_folders"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "media_folder_idx" ON "media" USING btree ("folder_id");
  CREATE INDEX "media_sizes_og_sizes_og_filename_idx" ON "media" USING btree ("sizes_og_filename");
  CREATE INDEX "payload_locked_documents_rels_seo_pages_id_idx" ON "payload_locked_documents_rels" USING btree ("seo_pages_id");
  CREATE INDEX "payload_locked_documents_rels_not_found_urls_id_idx" ON "payload_locked_documents_rels" USING btree ("not_found_urls_id");
  CREATE INDEX "payload_locked_documents_rels_redirects_id_idx" ON "payload_locked_documents_rels" USING btree ("redirects_id");
  CREATE INDEX "payload_locked_documents_rels_payload_folders_id_idx" ON "payload_locked_documents_rels" USING btree ("payload_folders_id");
  -- ── Site-content-globals (per site anders, dus generiek) ──────────────────────────────
  -- Een template-migratie mag geen site-specifieke tabellen bij naam noemen (docs/MAINTAINING.md).
  -- Dit blok zoekt ze zelf op: voor ELKE content-global wat Payload voor drafts verwacht, en
  -- voor ELKE tabel met de seo-groep de nieuwe SEO-kolommen. Idempotent.
  -- Global = tabel T met versietabel _T_v zonder parent_id (collections hebben die wel).
  DO $$
  DECLARE
    g text; v text; t text; c record;
    keep text[] := ARRAY['id','_order','_parent_id','parent_id','order','path','locale','_locale','_uuid','created_at','updated_at'];
  BEGIN
    FOR g IN
      SELECT substr(vt.table_name, 2, length(vt.table_name) - 3)
      FROM information_schema.tables vt
      WHERE vt.table_schema = 'public' AND vt.table_name ~ '^_.+_v$'
        AND to_regclass('public.' || quote_ident(substr(vt.table_name, 2, length(vt.table_name) - 3))) IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM information_schema.columns pc
          WHERE pc.table_schema = 'public' AND pc.table_name = vt.table_name AND pc.column_name = 'parent_id')
    LOOP
      v := '_' || g || '_v';
      -- Concepten: _status op de global (bestaande inhoud = gepubliceerd), wie-wat-wanneer.
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = g AND column_name = '_status') THEN
        EXECUTE format('CREATE TYPE "public".%I AS ENUM(''draft'', ''published'')', 'enum_' || g || '_status');
        EXECUTE format('ALTER TABLE %I ADD COLUMN "_status" %I DEFAULT ''draft''', g, 'enum_' || g || '_status');
        EXECUTE format('UPDATE %I SET "_status" = ''published''', g);
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("_status")', g || '__status_idx', g);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = g AND column_name = 'updated_by_id') THEN
        EXECUTE format('ALTER TABLE %I ADD COLUMN "updated_by_id" integer', g);
        EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY ("updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action', g, g || '_updated_by_id_users_id_fk');
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("updated_by_id")', g || '_updated_by_idx', g);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = v AND column_name = 'version__status') THEN
        EXECUTE format('CREATE TYPE "public".%I AS ENUM(''draft'', ''published'')', 'enum_' || v || '_version_status');
        EXECUTE format('ALTER TABLE %I ADD COLUMN "version__status" %I DEFAULT ''draft''', v, 'enum_' || v || '_version_status');
        EXECUTE format('ALTER TABLE %I ADD COLUMN "latest" boolean', v);
        EXECUTE format('ALTER TABLE %I ADD COLUMN "autosave" boolean', v);
        EXECUTE format('UPDATE %I SET "version__status" = ''published''', v);
        EXECUTE format('UPDATE %I SET "latest" = (id = (SELECT max(id) FROM %I))', v, v);
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("version__status")', v || '_version_version__status_idx', v);
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("latest")', v || '_latest_idx', v);
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("autosave")', v || '_autosave_idx', v);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = v AND column_name = 'version_updated_by_id') THEN
        EXECUTE format('ALTER TABLE %I ADD COLUMN "version_updated_by_id" integer', v);
        EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY ("version_updated_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action', v, v || '_version_updated_by_id_users_id_fk');
        EXECUTE format('CREATE INDEX %I ON %I USING btree ("version_updated_by_id")', v || '_version_version_updated_by_idx', v);
      END IF;
      -- Met drafts zijn verplichte velden in de database niet meer NOT NULL (een concept mag
      -- leeg zijn): in de global, de versietabel en hun array-subtabellen (FK met cascade).
      FOR t IN
        WITH RECURSIVE tree(name) AS (
          SELECT g::text COLLATE "C" UNION SELECT v::text COLLATE "C"
          UNION
          SELECT cl.relname::text COLLATE "C" FROM pg_constraint k
            JOIN pg_class cl ON cl.oid = k.conrelid
            JOIN pg_class rf ON rf.oid = k.confrelid
            JOIN tree ON tree.name = rf.relname::text COLLATE "C"
          WHERE k.contype = 'f' AND k.confdeltype = 'c'
        )
        SELECT name FROM tree
      LOOP
        FOR c IN SELECT column_name FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = t AND is_nullable = 'NO' AND NOT (column_name = ANY(keep))
        LOOP
          EXECUTE format('ALTER TABLE %I ALTER COLUMN %I DROP NOT NULL', t, c.column_name);
        END LOOP;
      END LOOP;
    END LOOP;

    -- Nieuwe SEO-velden (src/content/seo.ts) op elke tabel met de seo-groep (globals én
    -- collections) en in hun versietabellen.
    FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'seo_title' LOOP
      EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "seo_focus_keyword" varchar, ADD COLUMN IF NOT EXISTS "seo_canonical" varchar, ADD COLUMN IF NOT EXISTS "seo_noindex" boolean, ADD COLUMN IF NOT EXISTS "seo_nofollow" boolean, ADD COLUMN IF NOT EXISTS "seo_exclude_from_sitemap" boolean, ADD COLUMN IF NOT EXISTS "seo_og_title" varchar, ADD COLUMN IF NOT EXISTS "seo_og_description" varchar, ADD COLUMN IF NOT EXISTS "seo_json_ld" jsonb, ADD COLUMN IF NOT EXISTS "seo_page_code" varchar', t);
    END LOOP;
    FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'version_seo_title' LOOP
      EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS "version_seo_focus_keyword" varchar, ADD COLUMN IF NOT EXISTS "version_seo_canonical" varchar, ADD COLUMN IF NOT EXISTS "version_seo_noindex" boolean, ADD COLUMN IF NOT EXISTS "version_seo_nofollow" boolean, ADD COLUMN IF NOT EXISTS "version_seo_exclude_from_sitemap" boolean, ADD COLUMN IF NOT EXISTS "version_seo_og_title" varchar, ADD COLUMN IF NOT EXISTS "version_seo_og_description" varchar, ADD COLUMN IF NOT EXISTS "version_seo_json_ld" jsonb, ADD COLUMN IF NOT EXISTS "version_seo_page_code" varchar', t);
    END LOOP;
  END $$;`)

}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "seo_pages_faq" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "seo_pages_breadcrumbs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "seo_pages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "seo_pages_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_seo_pages_v_version_faq" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_seo_pages_v_version_breadcrumbs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_seo_pages_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_seo_pages_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "not_found_urls" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "redirects" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "redirects_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "exports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "exports_texts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imports" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs_log" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_jobs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_folders_folder_type" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payload_folders" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "settings_blocked_bots" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "settings_not_found_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "settings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_settings_v_version_blocked_bots" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_settings_v_version_not_found_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_settings_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "company_opening_hours_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "company_opening_hours" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "company" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_company_v_version_opening_hours_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_company_v_version_opening_hours" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_company_v" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "seo_pages_faq" CASCADE;
  DROP TABLE "seo_pages_breadcrumbs" CASCADE;
  DROP TABLE "seo_pages" CASCADE;
  DROP TABLE "seo_pages_rels" CASCADE;
  DROP TABLE "_seo_pages_v_version_faq" CASCADE;
  DROP TABLE "_seo_pages_v_version_breadcrumbs" CASCADE;
  DROP TABLE "_seo_pages_v" CASCADE;
  DROP TABLE "_seo_pages_v_rels" CASCADE;
  DROP TABLE "not_found_urls" CASCADE;
  DROP TABLE "redirects" CASCADE;
  DROP TABLE "redirects_rels" CASCADE;
  DROP TABLE "exports" CASCADE;
  DROP TABLE "exports_texts" CASCADE;
  DROP TABLE "imports" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_folders_folder_type" CASCADE;
  DROP TABLE "payload_folders" CASCADE;
  DROP TABLE "settings_blocked_bots" CASCADE;
  DROP TABLE "settings_not_found_links" CASCADE;
  DROP TABLE "settings" CASCADE;
  DROP TABLE "_settings_v_version_blocked_bots" CASCADE;
  DROP TABLE "_settings_v_version_not_found_links" CASCADE;
  DROP TABLE "_settings_v" CASCADE;
  DROP TABLE "company_opening_hours_days" CASCADE;
  DROP TABLE "company_opening_hours" CASCADE;
  DROP TABLE "company" CASCADE;
  DROP TABLE "_company_v_version_opening_hours_days" CASCADE;
  DROP TABLE "_company_v_version_opening_hours" CASCADE;
  DROP TABLE "_company_v" CASCADE;
  ALTER TABLE "media" DROP CONSTRAINT "media_folder_id_payload_folders_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_seo_pages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_not_found_urls_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_redirects_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_payload_folders_fk";
  
  
  
  DROP INDEX "media_folder_idx";
  DROP INDEX "media_sizes_og_sizes_og_filename_idx";
  DROP INDEX "payload_locked_documents_rels_seo_pages_id_idx";
  DROP INDEX "payload_locked_documents_rels_not_found_urls_id_idx";
  DROP INDEX "payload_locked_documents_rels_redirects_id_idx";
  DROP INDEX "payload_locked_documents_rels_payload_folders_id_idx";
  ALTER TABLE "media" ALTER COLUMN "alt" SET NOT NULL;
  ALTER TABLE "media" DROP COLUMN "decorative";
  ALTER TABLE "media" DROP COLUMN "caption";
  ALTER TABLE "media" DROP COLUMN "folder_id";
  ALTER TABLE "media" DROP COLUMN "sizes_og_url";
  ALTER TABLE "media" DROP COLUMN "sizes_og_width";
  ALTER TABLE "media" DROP COLUMN "sizes_og_height";
  ALTER TABLE "media" DROP COLUMN "sizes_og_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_og_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_og_filename";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "seo_pages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "not_found_urls_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "redirects_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "payload_folders_id";
  DROP TYPE "public"."enum_seo_pages_layout";
  DROP TYPE "public"."enum_seo_pages_status";
  DROP TYPE "public"."enum__seo_pages_v_version_layout";
  DROP TYPE "public"."enum__seo_pages_v_version_status";
  DROP TYPE "public"."enum_redirects_type";
  DROP TYPE "public"."enum_redirects_to_type";
  DROP TYPE "public"."enum_exports_format";
  DROP TYPE "public"."enum_exports_sort_order";
  DROP TYPE "public"."enum_exports_drafts";
  DROP TYPE "public"."enum_imports_import_mode";
  DROP TYPE "public"."enum_imports_status";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_payload_folders_folder_type";
  DROP TYPE "public"."enum_settings_blocked_bots";
  DROP TYPE "public"."enum_settings_status";
  DROP TYPE "public"."enum__settings_v_version_blocked_bots";
  DROP TYPE "public"."enum__settings_v_version_status";
  DROP TYPE "public"."enum_company_opening_hours_days";
  DROP TYPE "public"."enum_company_status";
  DROP TYPE "public"."enum__company_v_version_opening_hours_days";
  DROP TYPE "public"."enum__company_v_version_status";`)
}
