export interface StoredCvMeta {
  name: string;
  size: number;
  savedAt: string;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
  trackedCount: number;
  outreachCount: number;
  sentEmailsCount: number;
  repliesCount: number;
  mailboxConnected: boolean;
  hasProjects: boolean;
  hasProfile: boolean;
  degree: string;
  field: string;
  university: string;
  cvFile: StoredCvMeta | null;
}

export interface AdminStatBucket {
  label: string;
  count: number;
}

export interface AdminPlatformStats {
  totals: {
    users: number;
    students: number;
    admins: number;
    newLast7Days: number;
    newLast30Days: number;
    activeSessions: number;
    profilesSaved: number;
    profilesWithProjects: number;
    profilesWithGpa: number;
    profilesWithIelts: number;
    cvFiles: number;
    cvTotalBytes: number;
    opportunities: number;
    opportunitiesFunded: number;
    opportunitiesEuraxess: number;
    opportunitiesCurated: number;
    opportunityCountries: number;
    professors: number;
    trackedItems: number;
    outreachDrafts: number;
    emailsSent: number;
    emailsReplied: number;
    connectedMailboxes: number;
    dncEntries: number;
    consentAccepted: number;
  };
  stageBreakdown: { stage: string; label: string; count: number }[];
  opportunityTypes: AdminStatBucket[];
  topOpportunityCountries: AdminStatBucket[];
  topStudentCountries: AdminStatBucket[];
  topStudentFields: AdminStatBucket[];
  signupsByMonth: AdminStatBucket[];
  funnel: AdminStatBucket[];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
