export type PlaybackProgress = {
  currentTime: number;
  duration: number;
  isFinished: boolean;
};

export async function indexProgress(progress: Record<string, PlaybackProgress>) {
  const entries = await Promise.all(
    Object.entries(progress).map(async ([url, data]) => {
      const normalized = url.includes("dropbox.com")
        ? url.replace("www.dropbox.com", "dl.dropboxusercontent.com")
            .replace("dropbox.com", "dl.dropboxusercontent.com")
            .replace("dl=0", "raw=1")
        : url;
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
      const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      return [key, data] as const;
    })
  );

  return Object.fromEntries(entries);
}
