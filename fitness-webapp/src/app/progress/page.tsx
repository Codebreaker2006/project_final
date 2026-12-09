import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProgressView from "@/components/progress/ProgressView";
import { toGoalSettings, toProfileData } from "@/lib/profile";

export default async function ProgressPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) redirect("/survey");

  return <ProgressView profile={toProfileData(profile)} initialGoal={toGoalSettings(profile)} />;
}
