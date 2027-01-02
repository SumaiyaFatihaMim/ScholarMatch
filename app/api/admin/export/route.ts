import {NextResponse} from "next/server";
import type {QueryResultRow} from "pg";
import {decodeWorkspace,loadAdminSnapshot} from "@/lib/admin-stats";
import {getAuthenticatedUser} from "@/lib/auth";
import type {Profile,Store} from "@/lib/data";
import {getPool} from "@/lib/db";

export const runtime="nodejs";

interface ExportRow extends QueryResultRow{
  id:string;
  name:string;
  email:string;
  is_admin:boolean;
  created_at:Date|string;
  data_json:Store|string|null;
}

function csvCell(value:unknown):string{
  let text=value instanceof Date?value.toISOString():value==null?"":String(value);
  if(/^[\t\r\n ]*[=+\-@]/.test(text))text=`'${text}`;
  return `"${text.replaceAll('"','""')}"`;
}

function makeCsv(headers:string[],rows:unknown[][]):string{
  return `\uFEFF${[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

function csvResponse(filename:string,content:string){
  return new Response(content,{
    headers:{
      "Content-Type":"text/csv; charset=utf-8",
      "Content-Disposition":`attachment; filename="${filename}"`,
      "Cache-Control":"no-store",
    },
  });
}

function jsonResponse(filename:string,payload:unknown){
  return new Response(JSON.stringify(payload,null,2),{
    headers:{
      "Content-Type":"application/json; charset=utf-8",
      "Content-Disposition":`attachment; filename="${filename}"`,
      "Cache-Control":"no-store",
    },
  });
}

const VALID_TYPES=new Set(["personal","academic","opportunities","professors","summary","all"]);

export async function GET(request:Request){
  const user=await getAuthenticatedUser();
  if(!user?.isAdmin)return NextResponse.json({error:"Administrator access is required."},{status:403});
  const params=new URL(request.url).searchParams;
  const type=params.get("type")||"";
  const format=params.get("format")==="json"||type==="all"?"json":"csv";
  if(!VALID_TYPES.has(type)){
    return NextResponse.json({error:"Choose a valid export type: personal, academic, opportunities, professors, summary, or all."},{status:400});
  }
  const exportedAt=new Date().toISOString();

  try{
    if(type==="opportunities"||type==="professors"||type==="summary"||type==="all"){
      const snapshot=await loadAdminSnapshot();

      if(type==="all"){
        return jsonResponse("scholarmatch-platform-export.json",{
          exportedAt,
          totals:snapshot.stats.totals,
          stageBreakdown:snapshot.stats.stageBreakdown,
          funnel:snapshot.stats.funnel,
          signupsByMonth:snapshot.stats.signupsByMonth,
          users:snapshot.users,
          opportunities:snapshot.opportunities,
          professors:snapshot.professors,
        });
      }

      if(type==="opportunities"){
        if(format==="json")return jsonResponse("scholarmatch-opportunities.json",{exportedAt,count:snapshot.opportunities.length,opportunities:snapshot.opportunities});
        return csvResponse(
          "scholarmatch-opportunities.csv",
          makeCsv(
            ["ID","Title","Organization","Department","Country","City","Degree","Opportunity Kind","Main Field","All Research Fields","EU Funding Programme","Funding Amount","Funded","Source","Deadline","URL","Description"],
            snapshot.opportunities.map(opp=>[
              opp.id,opp.title,opp.organization,opp.department||"",opp.country,opp.city||"",opp.type,opp.opportunityKind||"",opp.area,
              (opp.researchFields||[opp.area]).join("; "),opp.euFundingProgramme||"",opp.fundingAmount||"",
              opp.funded?"Yes":"No",opp.source||"curated",opp.deadline||"",opp.url||"",opp.description,
            ]),
          ),
        );
      }

      if(type==="professors"){
        if(format==="json")return jsonResponse("scholarmatch-professors.json",{exportedAt,count:snapshot.professors.length,professors:snapshot.professors});
        return csvResponse(
          "scholarmatch-professors.csv",
          makeCsv(
            ["ID","Name","Institution","Country","Topics","Email","h-index","Verified domain","Paper","URL","Source"],
            snapshot.professors.map(prof=>[
              prof.id,prof.name,prof.institution,prof.country,prof.topics.join("; "),
              prof.email||"",prof.hIndex??"",prof.verifiedDomain||"",prof.paper,prof.url,prof.source,
            ]),
          ),
        );
      }

      const t=snapshot.stats.totals;
      const summaryRows:Array<[string,string,number]>=[
        ["Users","Total registered accounts",t.users],
        ["Users","Students",t.students],
        ["Users","Administrators",t.admins],
        ["Users","New users (last 7 days)",t.newLast7Days],
        ["Users","New users (last 30 days)",t.newLast30Days],
        ["Users","Active sessions",t.activeSessions],
        ["Profiles & CVs","Academic profiles saved",t.profilesSaved],
        ["Profiles & CVs","Profiles with projects",t.profilesWithProjects],
        ["Profiles & CVs","Profiles with GPA",t.profilesWithGpa],
        ["Profiles & CVs","Profiles with IELTS",t.profilesWithIelts],
        ["Profiles & CVs","Uploaded CV files",t.cvFiles],
        ["Profiles & CVs","Stored CV bytes",t.cvTotalBytes],
        ["Catalog","Total opportunities",t.opportunities],
        ["Catalog","Funded opportunities",t.opportunitiesFunded],
        ["Catalog","EURAXESS opportunities",t.opportunitiesEuraxess],
        ["Catalog","Admin-curated opportunities",t.opportunitiesCurated],
        ["Catalog","Opportunity countries",t.opportunityCountries],
        ["Catalog","Curated professors",t.professors],
        ["Activity","Tracked application items",t.trackedItems],
        ["Activity","Outreach drafts",t.outreachDrafts],
        ["Activity","Emails sent",t.emailsSent],
        ["Activity","Replies received",t.emailsReplied],
        ["Activity","Connected Gmail mailboxes",t.connectedMailboxes],
        ["Compliance","Consent accepted users",t.consentAccepted],
        ["Compliance","Do-Not-Contact entries",t.dncEntries],
      ];
      if(format==="json")return jsonResponse("scholarmatch-platform-summary.json",{exportedAt,stats:snapshot.stats});
      return csvResponse(
        "scholarmatch-platform-summary.csv",
        makeCsv(["Category","Metric","Value","Exported At"],summaryRows.map(([cat,metric,value])=>[cat,metric,value,exportedAt])),
      );
    }

    const {rows}=await getPool().query<ExportRow>(
      `SELECT u.id,u.name,u.email,u.is_admin,u.created_at,w.data_json
       FROM users u LEFT JOIN user_workspaces w ON w.user_id=u.id
       ORDER BY u.created_at DESC,u.id DESC`,
    );
    const snapshotUsers=rows.map(row=>{
      const workspace=decodeWorkspace(row.data_json);
      return {row,profile:workspace?.profile as Profile|undefined,trackedCount:workspace?.tracked.length||0,outreachCount:workspace?.recipients.length||0};
    });

    if(type==="personal"){
      if(format==="json"){
        return jsonResponse("scholarmatch-personal-users.json",{
          exportedAt,
          count:snapshotUsers.length,
          users:snapshotUsers.map(({row,profile,trackedCount,outreachCount})=>({
            id:row.id,
            accountName:row.name,
            accountEmail:row.email,
            profileName:profile?.name||"",
            profileEmail:profile?.email||"",
            role:Boolean(row.is_admin)?"Administrator":"Student",
            trackedCount,
            outreachCount,
            joinedAt:row.created_at,
          })),
        });
      }
      return csvResponse(
        "scholarmatch-personal-users.csv",
        makeCsv(
          ["User ID","Account name","Account email","Profile name","Profile email","Role","Tracked items","Outreach drafts","Joined"],
          snapshotUsers.map(({row,profile,trackedCount,outreachCount})=>[
            row.id,row.name,row.email,profile?.name,profile?.email,Boolean(row.is_admin)?"Administrator":"Student",trackedCount,outreachCount,row.created_at,
          ]),
        ),
      );
    }

    if(format==="json"){
      return jsonResponse("scholarmatch-academic-users.json",{
        exportedAt,
        count:snapshotUsers.length,
        profiles:snapshotUsers.map(({row,profile})=>({
          userId:row.id,
          accountName:row.name,
          accountEmail:row.email,
          ...profile,
        })),
      });
    }
    return csvResponse(
      "scholarmatch-academic-users.csv",
      makeCsv(
        ["User ID","Account name","University","Graduation year","Current degree","Degree sought","Field","GPA","GPA scale","IELTS","h-index","Scholar URL","Skills","Research interests","Projects","Target countries","Funding required","Research statement"],
        snapshotUsers.map(({row,profile})=>[
          row.id,row.name,profile?.university,profile?.graduationYear,profile?.currentDegree||"",profile?.degree,profile?.field,
          profile?.gpa,profile?.gpaScale,profile?.ielts,profile?.hIndex??"",profile?.scholarUrl||"",
          profile?.skills,profile?.interests,profile?.projects,profile?.targetCountries,
          profile?.fundingRequired===undefined?"":profile.fundingRequired?"Yes":"No",profile?.statement,
        ]),
      ),
    );
  }catch(error){
    console.error("Could not export admin user data",error);
    return NextResponse.json({error:"Could not export user data. Try again."},{status:503});
  }
}
