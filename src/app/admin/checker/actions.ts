"use server";

import { createClient } from "@/utils/supabase/server";

const allowedHosts = new Set([
  "archive.org",
  "dl.dropboxusercontent.com",
  "dl.dropbox.com",
]);

function allowedDestination(input: string, base?: URL) {
  const url = new URL(input, base);
  const archiveMediaHost = /^(ia\d+\.us|dn\d+\.ca)\.archive\.org$/.test(url.hostname);

  if (url.protocol !== "https:" || url.port || url.username || url.password ||
      (!allowedHosts.has(url.hostname) && !archiveMediaHost)) {
    throw new Error("Destino no permitido");
  }

  return url;
}

export async function checkVideoUrl(url: string) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return "Sin autorización";

  const { data: profile, error: roleError } = await supabase
    .from("user_data")
    .select("role")
    .eq("user_id", user.id)
    .single();
  if (roleError || profile?.role !== "admin") return "Sin autorización";

  const signal = AbortSignal.timeout(30_000);
  try {
    const input = new URL(url);
    if (input.hostname === "www.dropbox.com" || input.hostname === "dropbox.com") {
      input.hostname = "dl.dropboxusercontent.com";
      if (input.searchParams.get("dl") === "0") {
        input.searchParams.delete("dl");
        input.searchParams.set("raw", "1");
      }
    }

    let destination = allowedDestination(input.href);
    for (let redirects = 0; redirects <= 3; redirects++) {
      const response = await fetch(destination, {
        headers: { Range: "bytes=0-1" },
        redirect: "manual",
        signal,
        cache: "no-store",
      });
      await response.body?.cancel();

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || redirects === 3) return "Redirección no válida";
        destination = allowedDestination(location, destination);
        continue;
      }

      return response.status === 206 ? 200 : response.status;
    }
    return "Redirección no válida";
  } catch (error) {
    if (signal.aborted) return "TIMEOUT";
    return error instanceof Error && error.message === "Destino no permitido"
      ? "Destino no permitido"
      : "No se pudo comprobar el enlace";
  }
}
