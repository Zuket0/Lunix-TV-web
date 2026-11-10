"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

export async function deleteOwnAccount(password: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user?.email) return { error: "Vuelve a iniciar sesión." };
  if (typeof password !== "string" || !password || password.length > 1024) {
    return { error: "Introduce tu contraseña actual." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_data")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError || (profile && profile.role !== "user")) {
    return { error: "Esta cuenta requiere eliminación desde Supabase." };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !secret || !publicKey) {
    return { error: "La eliminación de cuentas no está configurada." };
  }

  const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
  const verifier = createSupabaseClient(url, publicKey, { auth });
  const { data, error } = await verifier.auth.signInWithPassword({ email: user.email, password });
  if (error || data.user?.id !== user.id) {
    return { error: "No se pudo verificar la contraseña." };
  }
  await verifier.auth.signOut({ scope: "local" });

  const admin = createSupabaseClient(url, secret, { auth });
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id, false);
  if (deleteError) return { error: "No se pudo eliminar la cuenta. Intenta de nuevo." };

  await supabase.auth.signOut({ scope: "local" });
  return { error: null };
}
