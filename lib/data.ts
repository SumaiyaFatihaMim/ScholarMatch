export type Degree = "Master's" | "PhD";
export type CurrentDegree = "Bachelor's" | "Master's" | "PhD";
export type Stage = "Interested" | "Preparing" | "Applied" | "Interview" | "Result";
export type View = "overview" | "profile" | "explore" | "recommendations" | "outreach" | "tracker" | "subscription" | "settings";

export type Profile = {
  name: string;
  email: string;
  university: string;
  graduationYear: string;
  currentDegree?: CurrentDegree;
  degree: Degree;
  field: string;
  gpa: number;
  gpaScale: number;
  ielts: number;
  skills: string;
  interests: string;
  projects: string;
  targetCountries: string;
  fundingRequired: boolean;
  statement: string;
  scholarUrl?: string;
  affiliation?: string;
  hIndex?: number;
};

export type Opportunity = {
  id: string;
  title: string;
  organization: string;
  country: string;
  city?: string;
  department?: string;
  type: string;
  opportunityKind?: string;
  area: string;
  researchFields?: string[];
  euFundingProgramme?: string;
  fundingAmount?: string | null;
  careerStage?: string;
  offersCount?: number | null;
  postedAt?: string | null;
  gpaMin: number | null;
  ieltsMin: number | null;
  skills: string[];
  funded: boolean;
  description: string;
  url?: string;
  deadline?: string | null;
  source?: "euraxess" | "curated" | "sample";
};

export type EmailSource = "homepage" | "paper_pdf" | "search_dork" | "openalex" | "manual" | null;

export type Professor = {
  id: string;
  name: string;
  institution: string;
  country: string;
  topics: string[];
  paper: string;
  url: string;
  source: "openalex" | "scholar" | "user" | "curated" | "sample";
  accepting: "Unknown";
  hIndex?: number;
  verifiedDomain?: string;
  email?: string | null;
  emailSource?: EmailSource;
  homepage?: string;
  matchScore?: number;
  matchedTags?: string[];
  priority?: "High" | "Medium" | "Low";
};

export type Tracked = { id: string; kind: "opportunity" | "professor"; title: string; subtitle: string; stage: Stage };
export type Recipient = {
  id: string;
  professor: Professor;
  approved: boolean;
  draftSubject?: string;
  draftBody?: string;
  modelUsed?: string;
};
export type SentLog = {
  id?: string;
  recipientId: string;
  recipientEmail: string;
  recipientName?: string | null;
  subject: string;
  status?: "sent" | "replied";
  sentAt: string;
  repliedAt?: string | null;
  replyClassification?: string | null;
  replySummary?: string | null;
  replySnippet?: string | null;
  threadId?: string | null;
};
export type NotificationItem = {
  id: string;
  kind: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};
export type Store = { profile: Profile; tracked: Tracked[]; recipients: Recipient[]; customProfessors?: Professor[] };

export const initialProfile: Profile = {
  name: "",
  email: "",
  university: "",
  graduationYear: "",
  degree: "Master's",
  field: "",
  gpa: 0,
  gpaScale: 4,
  ielts: 0,
  skills: "",
  interests: "",
  projects: "",
  targetCountries: "",
  fundingRequired: true,
  statement: "",
  scholarUrl: "",
  affiliation: "",
  hIndex: 0,
};

export const opportunities: Opportunity[] = [];
export const sampleProfessors: Professor[] = [];
export const initialStore: Store = { profile: initialProfile, tracked: [], recipients: [], customProfessors: [] };
