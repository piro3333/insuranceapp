/**
 * Provider Matching Service
 * 
 * Matches callers with healthcare providers based on:
 * - ZIP code proximity
 * - Insurance company acceptance
 * - Specialty/expertise alignment
 * 
 * Currently uses demo data - will be replaced with real provider database
 * when hospital partner is onboarded.
 */

export interface Provider {
  id: string;
  name: string;
  credentials: string;
  specialty: string;
  rating: number;
  reviewCount: number;
  address: string;
  zipCode: string;
  phone: string;
  insuranceAccepted: string[];
  expertise: string[];
  acceptingNew: boolean;
  schedulingUrl: string;
  nextAvailable: string; // e.g., "Tomorrow", "Next Monday"
}

export interface ProviderMatch {
  provider: Provider;
  distance: number; // approximate miles
  matchScore: number; // 0-100 match quality
  matchReason: string;
}

/**
 * Demo provider data - geographically distributed across multiple regions.
 * These will be replaced with real provider data from hospital partner.
 */
const DEMO_PROVIDERS: Provider[] = [
  // Bay Area / California
  {
    id: "dr-vincent-1",
    name: "Dr. Jyotsna Vincent",
    credentials: "MD",
    specialty: "Primary Care",
    rating: 5.0,
    reviewCount: 39,
    address: "15100 Los Gatos Blvd, Ste 4, Los Gatos, CA",
    zipCode: "95032",
    phone: "+14085551001",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield", "Cigna", "UnitedHealthcare"],
    expertise: ["chronic diabetes", "preventive care", "hypertension"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-vincent",
    nextAvailable: "Tomorrow at 2:00 PM",
  },
  {
    id: "dr-taunk-2",
    name: "Dr. Pardeep Taunk",
    credentials: "MD",
    specialty: "Primary Care",
    rating: 4.81,
    reviewCount: 58,
    address: "15100 Los Gatos Blvd, Ste 4, Los Gatos, CA",
    zipCode: "95032",
    phone: "+14085551002",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield", "Cigna"],
    expertise: ["pneumonia", "respiratory infections", "asthma"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-taunk",
    nextAvailable: "Wednesday at 10:00 AM",
  },
  {
    id: "dr-chen-3",
    name: "Dr. Sarah Chen",
    credentials: "MD",
    specialty: "Primary Care",
    rating: 4.95,
    reviewCount: 127,
    address: "2350 Mission College Blvd, Santa Clara, CA",
    zipCode: "95054",
    phone: "+14085551003",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield", "Cigna", "UnitedHealthcare", "Kaiser"],
    expertise: ["preventive care", "chronic disease management", "women's health"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-chen",
    nextAvailable: "Today at 4:30 PM",
  },
  {
    id: "dr-patel-4",
    name: "Dr. Raj Patel",
    credentials: "MD, FACP",
    specialty: "Internal Medicine",
    rating: 4.88,
    reviewCount: 203,
    address: "3801 Miranda Ave, Palo Alto, CA",
    zipCode: "94304",
    phone: "+16505551004",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield", "Cigna", "Anthem"],
    expertise: ["cardiology", "diabetes management", "geriatric care"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-patel",
    nextAvailable: "Friday at 9:00 AM",
  },
  // New York / East Coast
  {
    id: "dr-rodriguez-5",
    name: "Dr. Maria Rodriguez",
    credentials: "MD",
    specialty: "Family Medicine",
    rating: 4.92,
    reviewCount: 156,
    address: "123 Park Avenue, New York, NY",
    zipCode: "10017",
    phone: "+12125551005",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield", "Cigna", "Oscar", "UnitedHealthcare"],
    expertise: ["family care", "pediatrics", "preventive medicine"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-rodriguez",
    nextAvailable: "Tomorrow at 11:00 AM",
  },
  {
    id: "dr-williams-6",
    name: "Dr. James Williams",
    credentials: "MD, MPH",
    specialty: "Internal Medicine",
    rating: 4.75,
    reviewCount: 89,
    address: "450 Lexington Ave, New York, NY",
    zipCode: "10017",
    phone: "+12125551006",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield", "Empire", "Oxford"],
    expertise: ["infectious disease", "travel medicine", "occupational health"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-williams",
    nextAvailable: "Monday at 3:00 PM",
  },
  // Charlotte / North Carolina
  {
    id: "dr-johnson-7",
    name: "Dr. Angela Johnson",
    credentials: "DO",
    specialty: "Primary Care",
    rating: 4.97,
    reviewCount: 234,
    address: "1025 Morehead Medical Dr, Charlotte, NC",
    zipCode: "28204",
    phone: "+17045551007",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield NC", "Cigna", "UnitedHealthcare"],
    expertise: ["holistic care", "chronic pain management", "sports medicine"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-johnson",
    nextAvailable: "Today at 5:00 PM",
  },
  {
    id: "dr-kim-8",
    name: "Dr. David Kim",
    credentials: "MD",
    specialty: "Internal Medicine",
    rating: 4.85,
    reviewCount: 167,
    address: "200 Hawthorne Lane, Charlotte, NC",
    zipCode: "28202",
    phone: "+17045551008",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield NC", "Cigna", "Humana"],
    expertise: ["cardiology", "weight management", "diabetes"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-kim",
    nextAvailable: "Thursday at 10:30 AM",
  },
  // Texas
  {
    id: "dr-thompson-9",
    name: "Dr. Lisa Thompson",
    credentials: "MD, FAAFP",
    specialty: "Family Medicine",
    rating: 4.91,
    reviewCount: 312,
    address: "8345 Walnut Hill Lane, Dallas, TX",
    zipCode: "75231",
    phone: "+12145551009",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield TX", "Cigna", "UnitedHealthcare", "Molina"],
    expertise: ["pediatrics", "geriatrics", "mental health"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-thompson",
    nextAvailable: "Tomorrow at 9:00 AM",
  },
  {
    id: "dr-martinez-10",
    name: "Dr. Carlos Martinez",
    credentials: "MD",
    specialty: "Primary Care",
    rating: 4.78,
    reviewCount: 145,
    address: "6565 Fannin St, Houston, TX",
    zipCode: "77030",
    phone: "+17135551010",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield TX", "Cigna", "Memorial Hermann"],
    expertise: ["bilingual care", "chronic disease", "preventive care"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-martinez",
    nextAvailable: "Wednesday at 2:30 PM",
  },
  // Chicago / Midwest
  {
    id: "dr-anderson-11",
    name: "Dr. Michelle Anderson",
    credentials: "MD",
    specialty: "Internal Medicine",
    rating: 4.89,
    reviewCount: 198,
    address: "676 N St Clair St, Chicago, IL",
    zipCode: "60611",
    phone: "+13125551011",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield IL", "Cigna", "UnitedHealthcare"],
    expertise: ["women's health", "autoimmune disorders", "thyroid conditions"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-anderson",
    nextAvailable: "Friday at 11:00 AM",
  },
  {
    id: "dr-brown-12",
    name: "Dr. Robert Brown",
    credentials: "MD, FACP",
    specialty: "Primary Care",
    rating: 4.82,
    reviewCount: 276,
    address: "251 E Huron St, Chicago, IL",
    zipCode: "60611",
    phone: "+13125551012",
    insuranceAccepted: ["Aetna", "BlueCross BlueShield IL", "Cigna", "Humana", "Advocate"],
    expertise: ["cardiac care", "diabetes", "preventive medicine"],
    acceptingNew: true,
    schedulingUrl: "https://openscope.health/schedule/dr-brown",
    nextAvailable: "Monday at 8:30 AM",
  },
];

/**
 * Simple ZIP code to region mapping for demo purposes.
 * In production, this would use a proper geocoding service.
 */
const ZIP_REGION_MAP: Record<string, string[]> = {
  // California Bay Area
  "94": ["95032", "95054", "94304", "94040", "94086", "94087", "94301", "94306"],
  "95": ["95032", "95054", "95014", "95050", "95051", "95070", "95110", "95120"],
  // New York
  "10": ["10017", "10001", "10010", "10016", "10019", "10022", "10028", "10036"],
  "11": ["10017", "10001"],
  // Charlotte NC
  "28": ["28204", "28202", "28203", "28205", "28207", "28208", "28209", "28210"],
  // Texas - Dallas
  "75": ["75231", "75201", "75204", "75205", "75206", "75207", "75208", "75209"],
  // Texas - Houston
  "77": ["77030", "77001", "77002", "77003", "77004", "77005", "77006", "77007"],
  // Chicago
  "60": ["60611", "60601", "60602", "60603", "60604", "60605", "60606", "60607"],
};

/**
 * Calculate approximate distance between two ZIP codes.
 * This is a simplified demo calculation - production would use real geocoding.
 */
function calculateZipDistance(userZip: string, providerZip: string): number {
  // Same ZIP = 0 miles
  if (userZip === providerZip) return 0;
  
  // Same 3-digit prefix = nearby (1-10 miles)
  if (userZip.substring(0, 3) === providerZip.substring(0, 3)) {
    return Math.floor(Math.random() * 8) + 2; // 2-10 miles
  }
  
  // Same 2-digit prefix = same metro area (5-25 miles)
  if (userZip.substring(0, 2) === providerZip.substring(0, 2)) {
    return Math.floor(Math.random() * 20) + 5; // 5-25 miles
  }
  
  // Different region = far (50+ miles)
  return Math.floor(Math.random() * 100) + 50;
}

/**
 * Common specialty/service type aliases for fuzzy matching.
 * Maps common spoken phrases to standardized specialty names.
 */
const SPECIALTY_ALIASES: Record<string, string[]> = {
  "primary care": ["primary care", "pcp", "general doctor", "family doctor", "regular doctor", "general practitioner", "gp", "checkup", "annual physical", "routine care"],
  "internal medicine": ["internal medicine", "internist", "adult medicine"],
  "family medicine": ["family medicine", "family doctor", "family practice", "family physician"],
  "cardiology": ["cardiology", "cardiologist", "heart doctor", "heart specialist", "cardiac", "heart"],
  "dermatology": ["dermatology", "dermatologist", "skin doctor", "skin specialist"],
  "orthopedics": ["orthopedics", "orthopedic", "bone doctor", "joint doctor", "sports medicine", "bones", "joints"],
  "pediatrics": ["pediatrics", "pediatrician", "kids doctor", "children's doctor", "child doctor"],
  "obgyn": ["obgyn", "ob gyn", "gynecologist", "obstetrician", "women's health", "pregnancy", "prenatal"],
  "physical therapy": ["physical therapy", "pt", "physiotherapy", "rehab", "rehabilitation"],
  "mental health": ["mental health", "psychiatrist", "psychologist", "therapist", "counselor", "counseling", "depression", "anxiety"],
  "urgent care": ["urgent care", "walk in", "walk-in", "immediate care"],
  "endocrinology": ["endocrinology", "endocrinologist", "diabetes doctor", "thyroid doctor", "hormone"],
  "pulmonology": ["pulmonology", "pulmonologist", "lung doctor", "respiratory", "breathing", "asthma"],
  "gastroenterology": ["gastroenterology", "gastroenterologist", "gi doctor", "stomach doctor", "digestive"],
  "neurology": ["neurology", "neurologist", "brain doctor", "nerve doctor"],
  "ophthalmology": ["ophthalmology", "ophthalmologist", "eye doctor", "eyes"],
  "ent": ["ent", "ear nose throat", "otolaryngologist", "ear doctor"],
  "urology": ["urology", "urologist"],
  "rheumatology": ["rheumatology", "rheumatologist", "arthritis doctor", "autoimmune"],
};

/**
 * Normalize and match a specialty request to provider specialties/expertise.
 */
function matchSpecialty(
  provider: Provider,
  specialtyRequest: string | null
): { matches: boolean; score: number } {
  if (!specialtyRequest) {
    return { matches: true, score: 0 }; // No preference, all match
  }
  
  const normalizedRequest = specialtyRequest.toLowerCase().trim();
  
  // Check if the request matches the provider's specialty directly
  if (provider.specialty.toLowerCase().includes(normalizedRequest) ||
      normalizedRequest.includes(provider.specialty.toLowerCase())) {
    return { matches: true, score: 30 };
  }
  
  // Check expertise array
  const expertiseMatch = provider.expertise.some(exp => 
    exp.toLowerCase().includes(normalizedRequest) ||
    normalizedRequest.includes(exp.toLowerCase())
  );
  if (expertiseMatch) {
    return { matches: true, score: 25 };
  }
  
  // Check against aliases
  for (const [standardSpecialty, aliases] of Object.entries(SPECIALTY_ALIASES)) {
    const requestMatchesAlias = aliases.some(alias => 
      normalizedRequest.includes(alias) || alias.includes(normalizedRequest)
    );
    
    if (requestMatchesAlias) {
      // Check if provider matches this standard specialty
      const providerSpecialtyLower = provider.specialty.toLowerCase();
      const providerExpertiseLower = provider.expertise.map(e => e.toLowerCase());
      
      if (providerSpecialtyLower.includes(standardSpecialty) ||
          standardSpecialty.includes(providerSpecialtyLower)) {
        return { matches: true, score: 30 };
      }
      
      // Check expertise against aliases
      const expertiseAliasMatch = providerExpertiseLower.some(exp =>
        aliases.some(alias => exp.includes(alias) || alias.includes(exp))
      );
      if (expertiseAliasMatch) {
        return { matches: true, score: 20 };
      }
      
      // Primary care providers are generalists - partial match for most things
      if (providerSpecialtyLower.includes("primary care") || 
          providerSpecialtyLower.includes("family medicine") ||
          providerSpecialtyLower.includes("internal medicine")) {
        return { matches: true, score: 10 }; // Lower score for generalist match
      }
    }
  }
  
  // Fallback: if they asked for anything and provider is primary care, weak match
  if (provider.specialty.toLowerCase().includes("primary care") ||
      provider.specialty.toLowerCase().includes("family")) {
    return { matches: true, score: 5 };
  }
  
  return { matches: false, score: 0 };
}

/**
 * Calculate match score based on multiple factors.
 */
function calculateMatchScore(
  provider: Provider,
  userZip: string,
  insuranceCompany: string | null,
  specialtyRequest: string | null,
  distance: number
): { score: number; reason: string } {
  let score = 50; // Base score
  let reasons: string[] = [];
  
  // Specialty match (max 30 points) - this is important!
  const specialtyMatch = matchSpecialty(provider, specialtyRequest);
  if (specialtyRequest && specialtyMatch.score >= 20) {
    score += specialtyMatch.score;
    if (specialtyMatch.score >= 25) {
      reasons.push(`specializes in what you need`);
    }
  }
  
  // Distance factor (max 30 points)
  if (distance <= 5) {
    score += 30;
    reasons.push("very close to you");
  } else if (distance <= 15) {
    score += 20;
    reasons.push("nearby");
  } else if (distance <= 30) {
    score += 10;
  }
  
  // Insurance match (max 25 points)
  if (insuranceCompany) {
    const normalizedInsurance = insuranceCompany.toLowerCase();
    const acceptsInsurance = provider.insuranceAccepted.some(
      ins => ins.toLowerCase().includes(normalizedInsurance) ||
             normalizedInsurance.includes(ins.toLowerCase())
    );
    if (acceptsInsurance) {
      score += 25;
      reasons.push(`accepts ${insuranceCompany}`);
    }
  }
  
  // Rating factor (max 15 points)
  if (provider.rating >= 4.9) {
    score += 15;
    reasons.push("top rated");
  } else if (provider.rating >= 4.5) {
    score += 10;
  } else if (provider.rating >= 4.0) {
    score += 5;
  }
  
  // Accepting new patients (max 10 points)
  if (provider.acceptingNew) {
    score += 10;
    reasons.push("accepting new patients");
  }
  
  // High review count indicates trusted (max 5 points)
  if (provider.reviewCount >= 100) {
    score += 5;
  }
  
  // Cap at 100
  score = Math.min(score, 100);
  
  // Build reason string
  const reason = reasons.length > 0 
    ? reasons.slice(0, 2).join(" and ") 
    : "matches your criteria";
  
  return { score, reason };
}

/**
 * Normalizes a ZIP code input from speech recognition.
 * Handles common speech-to-text variations.
 */
export function normalizeZipCode(input: string): string | null {
  if (!input) return null;
  
  // Remove common speech artifacts
  let cleaned = input
    .toLowerCase()
    .replace(/zip\s*(code)?/gi, "")
    .replace(/is|it's|its|my|the/gi, "")
    .replace(/oh/gi, "0") // "nine five oh three two" -> "9 5 0 3 2"
    .replace(/zero/gi, "0")
    .replace(/one/gi, "1")
    .replace(/two/gi, "2")
    .replace(/three/gi, "3")
    .replace(/four/gi, "4")
    .replace(/five/gi, "5")
    .replace(/six/gi, "6")
    .replace(/seven/gi, "7")
    .replace(/eight/gi, "8")
    .replace(/nine/gi, "9")
    .replace(/[^0-9]/g, "") // Keep only digits
    .trim();
  
  // Must be exactly 5 digits
  if (cleaned.length === 5 && /^\d{5}$/.test(cleaned)) {
    return cleaned;
  }
  
  return null;
}

/**
 * Find the best matching providers for a caller based on their ZIP code,
 * insurance, and specialty/service type request.
 * 
 * @param userZip - The caller's ZIP code
 * @param insuranceCompany - Optional insurance company for better matching
 * @param specialtyRequest - Optional specialty/service type (e.g., "cardiologist", "primary care")
 * @param topN - Number of top matches to return (default 3)
 * @returns Array of provider matches, sorted by match score
 */
export function findMatchingProviders(
  userZip: string,
  insuranceCompany: string | null = null,
  specialtyRequest: string | null = null,
  topN: number = 3
): ProviderMatch[] {
  // Calculate distance and match score for each provider
  const matches: ProviderMatch[] = DEMO_PROVIDERS
    .filter(provider => provider.acceptingNew)
    // Pre-filter by specialty if requested (but allow partial matches)
    .filter(provider => {
      if (!specialtyRequest) return true;
      const { matches: doesMatch } = matchSpecialty(provider, specialtyRequest);
      return doesMatch;
    })
    .map(provider => {
      const distance = calculateZipDistance(userZip, provider.zipCode);
      const { score, reason } = calculateMatchScore(
        provider,
        userZip,
        insuranceCompany,
        specialtyRequest,
        distance
      );
      
      return {
        provider,
        distance,
        matchScore: score,
        matchReason: reason,
      };
    })
    // Sort by match score descending, then by distance ascending
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) {
        return b.matchScore - a.matchScore;
      }
      return a.distance - b.distance;
    });
  
  // Return top N matches
  return matches.slice(0, topN);
}

/**
 * Build a short URL for SMS containing provider info.
 * In production, this would create a tracked short link.
 */
export function buildProviderSmsUrl(matches: ProviderMatch[]): string {
  // For demo, use the scheduling URL of the top match
  // In production, this would be a custom landing page with all matches
  const baseUrl = process.env.PROVIDER_LANDING_URL ?? "https://openscope.health/providers";
  
  // Encode provider IDs for the landing page
  const providerIds = matches.map(m => m.provider.id).join(",");
  
  return `${baseUrl}?providers=${encodeURIComponent(providerIds)}`;
}

/**
 * Format provider matches for TTS announcement.
 */
export function formatMatchesForTts(matches: ProviderMatch[]): string {
  if (matches.length === 0) {
    return "I couldn't find any providers in your area right now. Please try again later or visit our website for more options.";
  }
  
  const top = matches[0];
  const others = matches.slice(1);
  
  let message = `I found ${matches.length} great doctor${matches.length > 1 ? "s" : ""} near you. `;
  message += `Your top match is ${top.provider.name}, a ${top.provider.specialty} specialist `;
  message += `about ${top.distance} miles away, who is ${top.matchReason}. `;
  
  if (others.length > 0) {
    message += `I'm also including ${others.length} other excellent option${others.length > 1 ? "s" : ""}. `;
  }
  
  message += "I'll text you a link with all their details and scheduling options right now.";
  
  return message;
}

/**
 * Format provider matches for SMS message.
 */
export function formatMatchesForSms(matches: ProviderMatch[], landingUrl: string): string {
  let message = "🏥 OpenScope - Your Top Doctor Matches:\n\n";
  
  matches.forEach((match, index) => {
    const p = match.provider;
    message += `${index + 1}. ${p.name}, ${p.credentials}\n`;
    message += `   ⭐ ${p.rating} rating • ${match.distance} mi away\n`;
    message += `   📅 Next: ${p.nextAvailable}\n\n`;
  });
  
  message += `📱 Book an appointment:\n${landingUrl}\n\n`;
  message += "Reply STOP to unsubscribe.";
  
  return message;
}

