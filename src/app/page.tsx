import { MotylekApp } from "@/components/MotylekApp";
import { getBootstrapData } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initialData = getBootstrapData();
  return <MotylekApp initialData={initialData} />;
}
