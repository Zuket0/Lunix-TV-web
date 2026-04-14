import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";

export function useCharacters() {
  const [characters, setCharacters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function getChars() {
      const supabase = createClient();
      const { data } = await supabase.from("characters").select("*").order("series", { ascending: true }).order("id", { ascending: true });
      
      if (data) {
        const mapped = data.map(c => ({
          id: c.id,
          series: c.series,
          name: c.name,
          img: c.img_url
        }));
        
        // Insertar personaje básico
        setCharacters([{ id: 0, series: "BÁSICO", name: "Ninguno", img: null }, ...mapped]);
      }
      setLoading(false);
    }
    getChars();
  }, []);

  return { characters, loading };
}