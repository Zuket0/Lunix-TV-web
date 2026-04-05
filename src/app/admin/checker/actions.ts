"use server";

export async function checkVideoUrl(url: string) {
  try {
    // 30 segundos max
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    
    let cleanUrl = url;
    if (cleanUrl.includes("dropbox.com")) {
      cleanUrl = cleanUrl.replace("www.dropbox.com", "dl.dropboxusercontent.com")
                         .replace("dropbox.com", "dl.dropboxusercontent.com")
                         .replace("dl=0", "raw=1");
    }

    const response = await fetch(cleanUrl, { 
      method: "GET", 
      headers: {
        "Range": "bytes=0-1",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36" // Carnet de humano
      },
      signal: controller.signal,
      cache: "no-store" 
    });
    
    clearTimeout(timeoutId);
    
    if (response.status === 206 || response.status === 200) {
        return 200; 
    }
    
    return response.status;
  } catch (error: any) {
    if (error.name === "AbortError") return "TIMEOUT";
    return `FALLO: ${error.message}`;
  }
}