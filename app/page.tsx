import { Hub } from "@/components/hub";
import subjectsFile from "@/data/subjects.json";
import type { Subject } from "@/lib/types";

export default function Home() {
  const subjects = subjectsFile.subjects as Subject[];

  return <Hub subjects={subjects} />;
}
