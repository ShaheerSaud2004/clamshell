// Google Material Symbols the model may use in answers. Anything else falls back
// to a default, because an unknown name would render as plain text.
export const ICONS = [
  // travel and places
  "flight", "train", "directions_bus", "directions_walk", "directions_bike", "hotel", "map", "location_on", "temple_buddhist", "landscape", "beach_access", "museum", "castle", "park", "public", "luggage",
  // food
  "restaurant", "ramen_dining", "local_cafe", "bakery_dining", "lunch_dining", "local_pizza", "icecream", "egg", "kitchen", "skillet", "liquor", "nutrition",
  // time and money
  "schedule", "calendar_month", "event", "timer", "bedtime", "wb_sunny", "payments", "savings", "shopping_cart", "sell",
  // people, home, health
  "person", "group", "family_restroom", "pets", "home", "cleaning_services", "fitness_center", "self_improvement", "spa", "favorite", "mood", "sentiment_very_satisfied",
  // ideas and work
  "lightbulb", "psychology", "school", "menu_book", "code", "terminal", "memory", "router", "dns", "lan", "wifi", "language", "devices", "laptop_mac", "build", "science", "rocket_launch",
  // things and nature
  "music_note", "movie", "sports_esports", "palette", "photo_camera", "local_florist", "eco", "water_drop", "local_fire_department", "bolt", "ac_unit",
  // signals
  "check_circle", "warning", "info", "star", "trending_up", "tips_and_updates", "auto_awesome", "celebration", "emoji_objects",
  // for the unhinged version
  "cruelty_free", "flutter_dash", "skull", "sentiment_extremely_dissatisfied", "toys", "cyclone", "bug_report", "local_police", "nightlight", "auto_fix_high",
] as const;

const SET = new Set<string>(ICONS);

/** The name if it's one we allow, else the fallback. */
export const safeIcon = (name: unknown, fallback: string) => (typeof name === "string" && SET.has(name.trim()) ? name.trim() : fallback);

export const ICON_HINT = `A Google Material Symbols name, exactly one of: ${ICONS.join(", ")}`;
