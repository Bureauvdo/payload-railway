import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_company_business_type" AS ENUM('HomeAndConstructionBusiness', 'GeneralContractor', 'Store', 'ProfessionalService', 'Restaurant', 'MedicalBusiness', 'AutomotiveBusiness', 'LegalService', 'FinancialService');
  CREATE TYPE "public"."enum__company_v_version_business_type" AS ENUM('HomeAndConstructionBusiness', 'GeneralContractor', 'Store', 'ProfessionalService', 'Restaurant', 'MedicalBusiness', 'AutomotiveBusiness', 'LegalService', 'FinancialService');
  ALTER TABLE "company" ADD COLUMN "business_type" "enum_company_business_type";
  ALTER TABLE "company" ADD COLUMN "geo_latitude" numeric;
  ALTER TABLE "company" ADD COLUMN "geo_longitude" numeric;
  ALTER TABLE "_company_v" ADD COLUMN "version_business_type" "enum__company_v_version_business_type";
  ALTER TABLE "_company_v" ADD COLUMN "version_geo_latitude" numeric;
  ALTER TABLE "_company_v" ADD COLUMN "version_geo_longitude" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "company" DROP COLUMN "business_type";
  ALTER TABLE "company" DROP COLUMN "geo_latitude";
  ALTER TABLE "company" DROP COLUMN "geo_longitude";
  ALTER TABLE "_company_v" DROP COLUMN "version_business_type";
  ALTER TABLE "_company_v" DROP COLUMN "version_geo_latitude";
  ALTER TABLE "_company_v" DROP COLUMN "version_geo_longitude";
  DROP TYPE "public"."enum_company_business_type";
  DROP TYPE "public"."enum__company_v_version_business_type";`)
}
