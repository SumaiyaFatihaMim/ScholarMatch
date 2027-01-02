# ScholarMatch System Diagrams & Naming Guide

Report-ready UML, ERD, DFD, and architecture diagrams for **ScholarMatch**.
Entity, class, and attribute names are kept **short, clear, and self-explanatory** so readers understand each role immediately, while mapping 1:1 to the real PostgreSQL schema (`database/schema.sql`) and TypeScript domain types (`lib/data.ts`).

ScholarMatch supports **two actors**:
- **Guest (No Login)**: Browses, searches, and filters live university opportunities (EURAXESS scholarships, fellowships, studentships, and funded Master's/PhD/Postdoc openings).
- **Student (Signed In)**: Uses the full workspace — CV/Profile & SOP review, Scholars discovery with match scoring & AI suggestions, tailored Gmail outreach with reply sync/classification, notifications, and 5-stage application tracking.

---

## 1. Quick Naming Reference (DB vs Diagram)

| Database Table / Type | Short Diagram Name | Why It Maps Cleanly |
| --- | --- | --- |
| `users` | `Student` | Registered student account |
| `auth_sessions` | `Session` | Login session token |
| `user_workspaces` (`data_json`) | `Workspace` | Stores `Profile`, `SavedItem[]`, `Draft[]`, custom `Scholar[]` |
| `platform_catalog` | `Catalog` | Shared live university `opportunities` & `professors` cache |
| `user_mailboxes` | `Mailbox` | Connected Gmail OAuth account & encrypted tokens |
| `outreach_logs` | `OutreachLog` | Sent emails & synced/classified replies |
| `user_notifications` | `Notification` | In-app reply alerts shown in the bell menu |
| `user_preferences` | `Preference` | Consent, retention days & daily send cap |
| `user_do_not_contact` | `DNC` | Per-student blocked recipient email list |
| `Tracked` (`lib/data.ts`) | `SavedItem` | Tracker Kanban card (`Saved` -> `Result`) |
| `Recipient` (`lib/data.ts`) | `Draft` | Outreach draft queued before sending |
| `Professor` (`lib/data.ts`) | `Scholar` | Researcher/faculty profile from OpenAlex/Scholar |

> **Tip:** Keep the real SQL table names (`user_workspaces`, `user_do_not_contact`, etc.) in code so the live Supabase database never breaks, and use the short names above inside thesis/report diagrams with this table as your mapping legend.

---

## 2. Entity-Relationship Diagram (ERD)

Covers all 9 RLS-enabled PostgreSQL tables in `public`:

```mermaid
erDiagram
    Student ||--o{ Session : "has"
    Student ||--o| Workspace : "owns"
    Student ||--o| Mailbox : "connects"
    Student ||--o| Preference : "sets"
    Student ||--o{ OutreachLog : "sends"
    Student ||--o{ Notification : "receives"
    Student ||--o{ DNC : "blocks"

    Student {
        bigint id PK
        string name
        string email UK
        string passwordHash
        timestamptz createdAt
    }

    Session {
        char64 tokenHash PK
        bigint userId FK
        timestamptz expiresAt
        timestamptz createdAt
    }

    Workspace {
        bigint userId PK,FK
        jsonb dataJson
        timestamptz updatedAt
    }

    Catalog {
        string catalogKey PK
        jsonb dataJson
        timestamptz updatedAt
    }

    Mailbox {
        bigint userId PK,FK
        string provider
        string email
        text encAccessToken
        text encRefreshToken
        timestamptz expiresAt
        timestamptz updatedAt
    }

    OutreachLog {
        bigint id PK
        bigint userId FK
        string scholarId
        string toEmail
        string toName
        string subject
        text body
        string threadId
        string status
        string replyClass
        text replySummary
        timestamptz sentAt
        timestamptz repliedAt
    }

    Notification {
        bigint id PK
        bigint userId FK
        string kind
        string title
        text message
        string link
        bool isRead
        timestamptz createdAt
    }

    Preference {
        bigint userId PK,FK
        timestamptz consentAt
        int retentionDays
        int dailySendCap
        timestamptz updatedAt
    }

    DNC {
        bigint id PK
        bigint userId FK
        string email
        string reason
        timestamptz createdAt
    }
```

> **Note:** `Workspace.dataJson` stores each student's `Profile`, `SavedItem[]` (tracker cards), `Draft[]` (outreach queue), and manually added `Scholar[]`. `Catalog.dataJson` holds the shared live `opportunities` (EURAXESS university funding & degrees) and `professors` (OpenAlex seed directory) cache.

---

## 3. Class Diagram

```mermaid
classDiagram
    class Student {
        +int id
        +string name
        +string email
        +signUp()
        +signIn()
        +signOut()
        +deleteAccount()
    }

    class Workspace {
        +Profile profile
        +SavedItem[] items
        +Draft[] drafts
        +Scholar[] customScholars
        +save()
        +reset()
    }

    class Profile {
        +string currentDegree
        +string degree
        +string field
        +float gpa
        +float gpaScale
        +float ielts
        +string skills
        +string interests
        +string projects
        +string countries
        +string scholarUrl
        +int hIndex
        +strength() int
    }

    class Opportunity {
        +string id
        +string title
        +string organization
        +string department
        +string country
        +string city
        +string type
        +string opportunityKind
        +string area
        +string[] researchFields
        +string euFundingProgramme
        +string fundingAmount
        +string deadline
        +string url
    }

    class Scholar {
        +string id
        +string name
        +string institution
        +string country
        +string[] topics
        +string paper
        +string url
        +string email
        +string emailSource
        +int hIndex
        +int matchScore
    }

    class SavedItem {
        +string id
        +string kind
        +string title
        +string subtitle
        +string stage
        +moveStage(stage)
    }

    class Draft {
        +string id
        +Scholar scholar
        +string subject
        +string body
        +bool approved
        +string modelUsed
    }

    class Mailbox {
        +string provider
        +string email
        +bool connected
        +sendEmail(draft)
        +syncReplies()
    }

    class OutreachLog {
        +int id
        +string toEmail
        +string subject
        +string status
        +string replyClass
        +string replySummary
        +date sentAt
        +date repliedAt
    }

    class Notification {
        +int id
        +string kind
        +string title
        +string message
        +bool isRead
        +markRead()
    }

    class Preference {
        +date consentAt
        +int retentionDays
        +int dailySendCap
    }

    class DNC {
        +string email
        +string reason
    }

    class MatchEngine {
        +scoreScholar(profile, scholar) int
        +rankScholars(profile, scholars) Scholar[]
    }

    class AIService {
        +extractCV(file) Profile
        +reviewSOP(text) Review
        +suggestScholars(profile, scholars) Suggestion[]
        +draftEmail(profile, scholar) Draft
        +classifyReply(text) string
    }

    class Catalog {
        +Opportunity[] opps
        +Scholar[] scholars
        +discoverEURAXESS(filters) Opportunity[]
        +refreshOpenAlex()
    }

    Student "1" --> "1" Workspace
    Student "1" --> "0..1" Mailbox
    Student "1" --> "0..1" Preference
    Student "1" --> "0..*" OutreachLog
    Student "1" --> "0..*" Notification
    Student "1" --> "0..*" DNC
    Workspace *-- "1" Profile
    Workspace *-- "0..*" SavedItem
    Workspace *-- "0..*" Draft
    Draft --> "1" Scholar
    SavedItem ..> Opportunity
    SavedItem ..> Scholar
    MatchEngine ..> Profile
    MatchEngine ..> Scholar
    AIService ..> Profile
    AIService ..> Scholar
    AIService ..> Draft
    AIService ..> OutreachLog
    Catalog o-- "0..*" Opportunity
    Catalog o-- "0..*" Scholar
```

---

## 4. DFD Level 0 (Context Diagram)

```mermaid
flowchart LR
    Guest["Guest Visitor\n(No Login)"]
    Student["Student User\n(Signed In)"]
    Sys(("0.0 ScholarMatch\nSystem"))
    OAuth["Google OAuth &\nGmail API"]
    OpenAlex["OpenAlex API\n(Key + Public)"]
    Euraxess["EURAXESS\nUniversity Feed"]
    ScholarExt["Google Scholar\n& Web/PDF"]
    AI["AI Providers\n(Gemini Fallback)"]

    Guest -->|"Search & filter by\ncountry, degree, field"| Sys
    Sys -->|"Live university\nopportunities"| Guest

    Student -->|"Profile, CV, filters,\napproved drafts"| Sys
    Sys -->|"Matched scholars, AI picks,\nreplies, tracker & alerts"| Student

    Sys <-->|"Login, send mail,\nread reply threads"| OAuth
    Sys <-->|"Search authors &\npublication metrics"| OpenAlex
    Sys <-->|"Fetch live scholarships,\nfellowships & degrees"| Euraxess
    Sys <-->|"Parse profile &\nfind emails"| ScholarExt
    Sys <-->|"CV extract, SOP review,\nsuggestions, drafts & classify"| AI
```

---

## 5. DFD Level 1 (Core Processes & Data Stores)

```mermaid
flowchart TD
    G["Guest (No Login)"]
    S["Student (Signed In)"]

    P1(("1.0 Auth &\nAccount"))
    P2(("2.0 Profile, CV\n& SOP AI"))
    P3(("3.0 Live University\nOpportunities"))
    P4(("4.0 Scholar Discovery,\nScore & AI Picks"))
    P5(("5.0 Outreach &\nReply Sync"))
    P6(("6.0 Tracker &\nNotifications"))

    D1[("D1: Student")]
    D2[("D2: Session")]
    D3[("D3: Workspace")]
    D4[("D4: Catalog")]
    D5[("D5: Mailbox")]
    D6[("D6: OutreachLog")]
    D7[("D7: Notification")]
    D8[("D8: Preference")]
    D9[("D9: DNC")]

    G -->|"Search / Country / Degree / Field"| P3
    S -->|"Search / Filter / Load more"| P3
    P3 <--> D4
    P3 -->|"University funding & degrees"| G
    P3 -->|"University funding & degrees"| S

    S -->|"Sign up / Sign in / Google"| P1
    P1 <--> D1
    P1 <--> D2
    P1 <--> D5

    S -->|"CV file / SOP / fields"| P2
    P2 <--> D3

    S -->|"Countries / fields / Scholar URL"| P4
    D3 -->|"Profile"| P4
    P4 -->|"Match score, emails & AI picks"| S

    S -->|"Draft / Approve / Send"| P5
    P5 <--> D5
    P5 <--> D8
    P5 <--> D9
    P5 <--> D6
    P5 -->|"New reply alert"| D7

    S -->|"Save / Drag stage"| P6
    P6 <--> D3
    P6 <--> D7
    D6 -->|"Sent / Reply badge"| P6
    P6 -->|"Kanban & bell alerts"| S
```

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    Guest(["Guest (No Login)"])
    Student(["Student (Signed In)"])

    subgraph SM["ScholarMatch System"]
        UC1("Browse & Filter University Opportunities")
        UC2("View Opportunity Details & Official Link")
        UC3("Sign Up / Sign In / Google Login")
        UC4("Upload Private CV & Import Scholar Profile")
        UC5("Run AI CV Extraction & SOP/CV Review")
        UC6("Discover, Match & Rank Scholars")
        UC7("Get AI Top 1-2 Scholar Suggestions")
        UC8("Generate AI Outreach & Follow-Up Drafts")
        UC9("Connect Gmail & Send Approved Emails")
        UC10("Sync Gmail Replies & Classify Intent")
        UC11("View Topbar Notification Alerts")
        UC12("Track Saved Opportunities & Scholars on Kanban")
        UC13("Manage Daily Cap, DNC, Consent & Account")
    end

    Guest --> UC1
    Guest --> UC2
    Guest --> UC3

    Student --> UC1
    Student --> UC2
    Student --> UC3
    Student --> UC4
    Student --> UC5
    Student --> UC6
    Student --> UC7
    Student --> UC8
    Student --> UC9
    Student --> UC10
    Student --> UC11
    Student --> UC12
    Student --> UC13
```

---

## 7. Sequence Diagrams

### A. Scholar Search, Match Scoring, AI Suggestion & Approved Gmail Outreach

```mermaid
sequenceDiagram
    actor U as Student
    participant UI as Next.js UI
    participant API as API Routes
    participant OA as OpenAlex (Key -> Public)
    participant AI as AI Service (Gemini)
    participant DB as PostgreSQL
    participant G as Gmail API

    U->>UI: Select countries & fields, click Search
    UI->>API: GET /api/openalex?q=...&countries=...&fields=...
    API->>OA: Fetch works (keyed first, public fallback)
    OA-->>API: Authors & institutions
    API-->>UI: Up to 15 matched & scored scholars

    U->>UI: Click AI suggest top 2
    UI->>API: POST /api/ai/suggest-scholars
    API->>AI: Rank top 1-2 grounded scholars
    AI-->>API: Picks, fit reasons & outreach angles
    API-->>UI: Highlighted AI picks

    U->>UI: Click Outreach on a Scholar
    UI->>API: POST /api/ai/draft
    API->>AI: Draft tailored email JSON
    AI-->>API: subject & body
    API-->>UI: Pre-filled draft

    U->>UI: Verify email, check Approve, click Send
    UI->>API: POST /api/outreach/send
    API->>DB: Check DNC list & 24h daily cap
    DB-->>API: Allowed
    API->>G: Send message via OAuth token
    G-->>API: messageId & threadId
    API->>DB: Insert OutreachLog (status = sent)
    API-->>UI: Sent confirmation & Tracker -> Applied
```

### B. Gmail Reply Sync & Notification Flow

```mermaid
sequenceDiagram
    actor U as Student
    participant UI as Outreach / Topbar
    participant API as /api/outreach/sync-replies
    participant DB as PostgreSQL
    participant G as Gmail API
    participant AI as AI Service

    U->>UI: Click Sync replies
    UI->>API: POST /api/outreach/sync-replies
    API->>DB: Load sent OutreachLogs & Mailbox
    API->>G: Fetch thread messages
    G-->>API: New incoming reply text
    API->>AI: Classify reply intent
    AI-->>API: Interested / More Info / etc.
    API->>DB: Update OutreachLog (status = replied)
    API->>DB: Insert Notification (isRead = false)
    API-->>UI: Updated logs & unreadCount
    UI-->>U: Bell badge & toast alert
```

---

## 8. State Diagram (Application Tracker Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> Saved : Save scholar or opportunity
    Saved --> Preparing : Start documents & outreach
    Preparing --> Applied : Submit application / send email
    Applied --> Interview : Positive reply / invite
    Applied --> Result : Direct decision
    Interview --> Result : Final outcome
    Result --> [*]

    note right of Saved
        UI label is "Saved"
        (stored value is "Interested")
    end note
```

---

## 9. System Architecture

```mermaid
flowchart TB
    subgraph Client["Browser / Mobile Web"]
        Web["React 19 + Next.js App Router\n(Public Guest Board & Student Workspace)"]
    end

    subgraph Server["Vercel Serverless Runtime"]
        API["Next.js Route Handlers\n(/api/auth, /api/cv, /api/workspace,\n/api/opportunities, /api/openalex,\n/api/scholar, /api/ai, /api/outreach)"]
        Py["Python Serverless Function\n(api/scholar_pipeline.py)"]
    end

    subgraph Data["Supabase / PostgreSQL"]
        PG[("PostgreSQL (9 RLS Tables)")]
        Storage[("Private CV Storage")]
        SupaAuth["Supabase Google OAuth"]
    end

    subgraph External["External APIs"]
        OA["OpenAlex API\n(API Key + Public Fallback)"]
        EX["EURAXESS Live University Feed"]
        GS["Google Scholar / PDF / DDG"]
        GM["Gmail API (Send & Read)"]
        LLM["Gemini / Claude / OpenAI / OpenRouter"]
    end

    Web <--> API
    API <--> PG
    API <--> Storage
    API <--> SupaAuth
    API <--> Py
    API <--> OA
    API <--> EX
    API <--> GM
    API <--> LLM
    Py <--> GS
    Py <--> OA
```
