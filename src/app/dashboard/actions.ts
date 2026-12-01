"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Users may only update their own save_history flag (enforced by RLS + column grant). */
export async function setSaveHistory(enabled: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");

  const { error } = await supabase.from("users").update({ save_history: enabled }).eq("id", user.id);
  if (error) throw new Error("Could not update your history setting.");
  revalidatePath("/dashboard");
}
