import "server-only";
import type { Opportunity, Professor } from "@/lib/data";
import { getPool, rollbackQuietly } from "@/lib/db";
import { fetchLiveOpportunities, fetchLiveSeedProfessors } from "@/lib/euraxess";
import type { PoolClient, QueryResultRow } from "pg";

type Catalog = { opportunities: Opportunity[]; professors: Professor[] };
interface CatalogRow extends QueryResultRow {
  catalog_key: string;
  data_json: Catalog["opportunities"] | Catalog["professors"] | string;
}

function decode<T>(value: T | string): T {
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function isDummyOpportunities(list: Opportunity[]): boolean {
  return list.length > 0 && list.every((o) => /^o\d+$/.test(o.id) && o.organization.startsWith("Demo "));
}

function needsMetadataUpgrade(list: Opportunity[]): boolean {
  const euraxess = list.filter((o) => o.source === "euraxess");
  if (!euraxess.length) return false;
  return euraxess.every((o) => !o.opportunityKind && !o.euFundingProgramme && !o.researchFields?.length);
}

function isDummyProfessors(list: Professor[]): boolean {
  return list.length > 0 && list.every((p) => p.source === "sample" || p.name.startsWith("Sample Researcher "));
}

export async function getPlatformCatalog(): Promise<Catalog> {
  const pool = getPool();
  const { rows } = await pool.query<CatalogRow>(
    "SELECT catalog_key,data_json FROM platform_catalog WHERE catalog_key IN ($1,$2)",
    ["opportunities", "professors"],
  );
  const catalog: Catalog = { opportunities: [], professors: [] };
  let hasOppsRow = false;
  let hasProfsRow = false;
  for (const row of rows) {
    if (row.catalog_key === "opportunities") {
      hasOppsRow = true;
      catalog.opportunities = decode(row.data_json) as Opportunity[];
    }
    if (row.catalog_key === "professors") {
      hasProfsRow = true;
      catalog.professors = decode(row.data_json) as Professor[];
    }
  }
  if (!Array.isArray(catalog.opportunities) || !Array.isArray(catalog.professors)) {
    throw new Error("The platform catalog contains invalid data.");
  }

  const needsOppsRefresh =
    !hasOppsRow ||
    catalog.opportunities.length === 0 ||
    isDummyOpportunities(catalog.opportunities) ||
    needsMetadataUpgrade(catalog.opportunities);
  const needsProfsRefresh = !hasProfsRow || catalog.professors.length === 0 || isDummyProfessors(catalog.professors);

  if (needsOppsRefresh || needsProfsRefresh) {
    const [liveOpps, liveProfs] = await Promise.all([
      needsOppsRefresh ? fetchLiveOpportunities(2) : Promise.resolve(catalog.opportunities),
      needsProfsRefresh ? fetchLiveSeedProfessors("machine learning") : Promise.resolve(catalog.professors),
    ]);
    if (needsOppsRefresh && liveOpps.length > 0) {
      const preservedCurated = catalog.opportunities.filter((o) => o.source !== "euraxess" && !/^o\d+$/.test(o.id));
      catalog.opportunities = [...liveOpps, ...preservedCurated].slice(0, 250);
    }
    if (needsProfsRefresh) catalog.professors = liveProfs;
    await savePlatformCatalog(catalog);
  }

  return catalog;
}

export async function savePlatformCatalog(catalog: Catalog): Promise<void> {
  const connection: PoolClient = await getPool().connect();
  try {
    await connection.query("BEGIN");
    for (const key of ["opportunities", "professors"] as const) {
      await connection.query(
        `INSERT INTO platform_catalog (catalog_key,data_json) VALUES ($1,$2)
         ON CONFLICT (catalog_key) DO UPDATE SET data_json=EXCLUDED.data_json,updated_at=CURRENT_TIMESTAMP`,
        [key, JSON.stringify(catalog[key])],
      );
    }
    await connection.query("COMMIT");
  } catch (error) {
    await rollbackQuietly(connection);
    throw error;
  } finally {
    connection.release();
  }
}
