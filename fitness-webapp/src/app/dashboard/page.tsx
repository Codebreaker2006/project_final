import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardView from "@/components/DashboardView";
import { toGoalSettings, toProfileData } from "@/lib/profile";

export default async function DashboardPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) redirect("/survey");

  return <DashboardView email={user.email ?? ""} profile={toProfileData(profile)} goal={toGoalSettings(profile)} />;
}
