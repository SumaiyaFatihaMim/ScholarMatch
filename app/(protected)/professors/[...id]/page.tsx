import ProfessorDetail from "@/components/scholarmatch/screens/professor-detail";

export default async function Page({ params }: { params: Promise<{ id: string[] }> }) {
  const { id } = await params;
  const joined = Array.isArray(id) ? id.join("/") : String(id || "");
  let decoded = joined;
  try {
    decoded = decodeURIComponent(joined);
  } catch {
    decoded = joined;
  }
  return <ProfessorDetail id={decoded} />;
}
