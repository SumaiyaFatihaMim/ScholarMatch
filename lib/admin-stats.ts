import "server-only";
import type { QueryResultRow } from "pg";
import type { AdminPlatformStats, AdminStatBucket, AdminUserSummary } from "@/lib/admin-types";
import { getPlatformCatalog } from "@/lib/catalog";
import { isCvStorageConfigured, listAllStoredCvMap, type StoredCv } from "@/lib/cv-storage";
import type { Opportunity, Professor, Profile, Store } from "@/lib/data";
import { getPool } from "@/lib/db";

interface RawUserRow extends QueryResultRow {
  id: string;
  name: string;
  email: string;
  is_admin: boolean;
  created_at: Date | string;
  data_json: Store | string | null;
}

interface CountByUserRow extends QueryResultRow {
  user_id: string;
  total: number;
  replied?: number;
}

export function decodeWorkspace(value: Store | string | null): Store | null {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as Store;
    } catch {
      return null;
    }
  }
  return value;
}

export function hasMeaningfulProfile(profile?: Profile | null): boolean {
  if (!profile) return false;
  return Boolean(
    profile.university?.trim() ||
      profile.field?.trim() ||
      profile.skills?.trim() ||
      profile.interests?.trim() ||
      profile.projects?.trim() ||
      profile.statement?.trim() ||
      profile.gpa > 0 ||
      profile.ielts > 0,
  );
}

async function safeQuery<T extends QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  try {
    const { rows } = await getPool().query<T>(sql, params);
    return rows;
  } catch (error) {
    console.error("Admin stats optional query skipped", error instanceof Error ? error.message : error);
    return [];
  }
}

async function safeCount(sql: string, params: unknown[] = []): Promise<number> {
  const rows = await safeQuery<{ total: number }>(sql, params);
  return Number(rows[0]?.total || 0);
}

function topBuckets(counts: Map<string, number>, limit = 6): AdminStatBucket[] {
  return [...counts.entries()]
    .filter(([label]) => label.trim().length > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

function increment(map: Map<string, number>, rawKey: string | undefined | null) {
  const key = (rawKey || "").trim();
  if (!key) return;
  map.set(key, (map.get(key) || 0) + 1);
}

function buildMonthSeries(dates: Array<Date | string>): AdminStatBucket[] {
  const now = new Date();
  const buckets: { key: string; label: string; count: number }[] = [];
  const lookup = new Map<string, { key: string; label: string; count: number }>();
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    const entry = { key, label, count: 0 };
    buckets.push(entry);
    lookup.set(key, entry);
  }
  for (const raw of dates) {
    const date = raw instanceof Date ? raw : new Date(raw);
    if (Number.isNaN(date.getTime())) continue;
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const entry = lookup.get(key);
    if (entry) entry.count += 1;
  }
  return buckets.map(({ label, count }) => ({ label, count }));
}

export async function loadAdminSnapshot(): Promise<{
  users: AdminUserSummary[];
  stats: AdminPlatformStats;
  cvStorageConfigured: boolean;
  opportunities: Opportunity[];
  professors: Professor[];
  cvMap: Map<string, StoredCv>;
}> {
  const cvStorageConfigured = isCvStorageConfigured();

  const [
    userRows,
    catalog,
    cvMap,
    outreachByUserRows,
    mailboxRows,
    activeSessions,
    dncEntries,
    consentAccepted,
  ] = await Promise.all([
    getPool().query<RawUserRow>(
      `SELECT u.id, u.name, u.email, u.is_admin, u.created_at, w.data_json
       FROM users u
       LEFT JOIN user_workspaces w ON w.user_id = u.id
       ORDER BY u.created_at DESC, u.id DESC`,
    ).then((res) => res.rows),
    getPlatformCatalog().catch((error) => {
      console.error("Admin stats catalog fetch failed", error);
      return { opportunities: [] as Opportunity[], professors: [] as Professor[] };
    }),
    listAllStoredCvMap(),
    safeQuery<CountByUserRow>(
      `SELECT user_id::text AS user_id,
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'replied')::int AS replied
       FROM outreach_logs
       GROUP BY user_id`,
    ),
    safeQuery<{ user_id: string }>("SELECT user_id::text AS user_id FROM user_mailboxes"),
    safeCount("SELECT COUNT(*)::int AS total FROM auth_sessions WHERE expires_at > CURRENT_TIMESTAMP"),
    safeCount("SELECT COUNT(*)::int AS total FROM user_do_not_contact"),
    safeCount("SELECT COUNT(*)::int AS total FROM user_preferences WHERE consent_accepted_at IS NOT NULL"),
  ]);

  const outreachByUser = new Map<string, { sent: number; replied: number }>();
  let emailsSent = 0;
  let emailsReplied = 0;
  for (const row of outreachByUserRows) {
    const sent = Number(row.total || 0);
    const replied = Number(row.replied || 0);
    outreachByUser.set(row.user_id, { sent, replied });
    emailsSent += sent;
    emailsReplied += replied;
  }

  const mailboxUserSet = new Set(mailboxRows.map((row) => row.user_id));

  const stageCounts = new Map<string, number>([
    ["Interested", 0],
    ["Preparing", 0],
    ["Applied", 0],
    ["Interview", 0],
    ["Result", 0],
  ]);
  const studentCountries = new Map<string, number>();
  const studentFields = new Map<string, number>();

  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

  let admins = 0;
  let newLast7Days = 0;
  let newLast30Days = 0;
  let profilesSaved = 0;
  let profilesWithProjects = 0;
  let profilesWithGpa = 0;
  let profilesWithIelts = 0;
  let trackedItems = 0;
  let outreachDrafts = 0;
  let usersWithTracked = 0;
  let usersWithSent = 0;

  const users: AdminUserSummary[] = userRows.map((row) => {
    const workspace = decodeWorkspace(row.data_json);
    const profile = workspace?.profile;
    const isAdmin = Boolean(row.is_admin);
    const createdDate = row.created_at instanceof Date ? row.created_at : new Date(row.created_at);
    const ageMs = nowMs - createdDate.getTime();
    if (isAdmin) admins += 1;
    if (ageMs >= 0 && ageMs <= sevenDaysMs) newLast7Days += 1;
    if (ageMs >= 0 && ageMs <= thirtyDaysMs) newLast30Days += 1;

    const hasProfile = hasMeaningfulProfile(profile);
    const hasProjects = Boolean(profile?.projects?.trim());
    if (hasProfile) profilesSaved += 1;
    if (hasProjects) profilesWithProjects += 1;
    if ((profile?.gpa || 0) > 0) profilesWithGpa += 1;
    if ((profile?.ielts || 0) > 0) profilesWithIelts += 1;

    if (profile?.field) increment(studentFields, profile.field);
    if (profile?.targetCountries) {
      for (const country of profile.targetCountries.split(/[,;/]+/)) {
        increment(studentCountries, country);
      }
    }

    const tracked = workspace?.tracked || [];
    const recipients = workspace?.recipients || [];
    trackedItems += tracked.length;
    outreachDrafts += recipients.length;
    if (tracked.length > 0) usersWithTracked += 1;

    for (const item of tracked) {
      const key = stageCounts.has(item.stage) ? item.stage : "Interested";
      stageCounts.set(key, (stageCounts.get(key) || 0) + 1);
    }

    const userOutreach = outreachByUser.get(row.id) || { sent: 0, replied: 0 };
    if (userOutreach.sent > 0) usersWithSent += 1;
    const cvFile = cvMap.get(row.id) || null;

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      isAdmin,
      createdAt: createdDate.toISOString(),
      trackedCount: tracked.length,
      outreachCount: recipients.length,
      sentEmailsCount: userOutreach.sent,
      repliesCount: userOutreach.replied,
      mailboxConnected: mailboxUserSet.has(row.id),
      hasProjects,
      hasProfile,
      degree: profile?.degree || "",
      field: profile?.field || "",
      university: profile?.university || "",
      cvFile,
    };
  });

  const opportunities = catalog.opportunities;
  const professors = catalog.professors;
  const oppTypeCounts = new Map<string, number>();
  const oppCountryCounts = new Map<string, number>();
  let opportunitiesFunded = 0;
  let opportunitiesEuraxess = 0;
  let opportunitiesCurated = 0;

  for (const opp of opportunities) {
    if (opp.funded) opportunitiesFunded += 1;
    if (opp.source === "euraxess") opportunitiesEuraxess += 1;
    else opportunitiesCurated += 1;
    increment(oppTypeCounts, opp.type || "Research");
    increment(oppCountryCounts, opp.country);
  }

  let cvTotalBytes = 0;
  for (const cv of cvMap.values()) {
    cvTotalBytes += cv.size || 0;
  }

  const stageLabelMap: Record<string, string> = {
    Interested: "Saved",
    Preparing: "Preparing",
    Applied: "Applied",
    Interview: "Interview",
    Result: "Result",
  };

  const stats: AdminPlatformStats = {
    totals: {
      users: users.length,
      students: users.length - admins,
      admins,
      newLast7Days,
      newLast30Days,
      activeSessions,
      profilesSaved,
      profilesWithProjects,
      profilesWithGpa,
      profilesWithIelts,
      cvFiles: cvMap.size,
      cvTotalBytes,
      opportunities: opportunities.length,
      opportunitiesFunded,
      opportunitiesEuraxess,
      opportunitiesCurated,
      opportunityCountries: oppCountryCounts.size,
      professors: professors.length,
      trackedItems,
      outreachDrafts,
      emailsSent,
      emailsReplied,
      connectedMailboxes: mailboxUserSet.size,
      dncEntries,
      consentAccepted,
    },
    stageBreakdown: [...stageCounts.entries()].map(([stage, count]) => ({
      stage,
      label: stageLabelMap[stage] || stage,
      count,
    })),
    opportunityTypes: topBuckets(oppTypeCounts, 6),
    topOpportunityCountries: topBuckets(oppCountryCounts, 6),
    topStudentCountries: topBuckets(studentCountries, 6),
    topStudentFields: topBuckets(studentFields, 6),
    signupsByMonth: buildMonthSeries(userRows.map((r) => r.created_at)),
    funnel: [
      { label: "Registered users", count: users.length },
      { label: "Academic profile saved", count: profilesSaved },
      { label: "CV file uploaded", count: cvMap.size },
      { label: "Applications tracked", count: usersWithTracked },
      { label: "Outreach email sent", count: usersWithSent },
    ],
  };

  return { users, stats, cvStorageConfigured, opportunities, professors, cvMap };
}
