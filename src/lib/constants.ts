
export const TYPE_MAP: { [key: string]: string[] } = {
  "movie": ["movie", "pelicula"],
  "serie": ["serie", "tvshow"],
  "anime": ["anime", "animacion"],
};

export const DICTIONARY: Record<string, string> = {
  Action: "Acción", Adventure: "Aventura", Comedy: "Comedia", Drama: "Drama",
  Fantasy: "Fantasía", SciFi: "Ciencia Ficción", Horror: "Terror", Romance: "Romance",
  Mystery: "Misterio", Thriller: "Suspenso", Animation: "Animación", Family: "Familiar",
  Crime: "Crimen", Psychological: "Psicológico", Dramedy: "Comedia Dramática",
  DarkComedy: "Humor Negro", Indie: "Independiente", Epic: "Épica", Melodrama: "Melodrama",
  Anime: "Anime", LiveAction: "Live Action", Isekai: "Isekai", Musical: "Musical",
  Sport: "Deportes", Youth: "Juventud"
};

export const TARGET_GENRES = [
  "Drama", "Action", "Comedy", "SciFi", "Crime", "Romance", "Horror", "Thriller", 
  "Mystery", "Adventure", "Fantasy", "Animation", "Psychological", "Indie", "DarkComedy", 
  "Family", "Musical",
];

export const TARGET_ORIGINS = [
  "Marvel", "DC", "Asiático", "Anime", "Live Action", "Animación"
];