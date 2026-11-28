export type Category =
  | "electronics" | "id_card" | "keys" | "bottle" | "bag"
  | "clothing" | "wallet" | "book" | "stationery" | "other";
export type Role = "student" | "staff" | "admin";

export interface Place {
  id: string; name: string; short: string;     // name = official Turkish name, short = English label
  shortTr?: string; locationScope?: "venue" | "gate" | "building-proxy"; campusMapId?: number; osmBuildingId?: string;
  lat: number; lng: number;
  floors: number;                              // 1 = single storey
  groundAltitudeM: number | null;              // for floor estimation; null = unknown
  isDropoff: boolean;                          // sensible "left it at" spot
  isOfficialDesk: boolean;                     // staffed lost & found (staff approval needed)
}

export interface User { id: string; name: string; role: Role; karma: number; deskPlaceId?: string; }

/** Captured on the device when the photo is taken (or read from EXIF). */
export interface CaptureMetadata {
  lat: number | null; lng: number | null; accuracyM: number | null;
  altitudeM: number | null; altitudeAccuracyM: number | null;
  headingDeg: number | null;
  capturedAt: string;                           // ISO
  source: "device_gps" | "exif" | "manual";
  // computed by the server:
  nearestPlaceId: string | null; distanceToPlaceM: number | null;
  floorEstimate: number | null;                 // from altitude vs place.groundAltitudeM (3.5 m per floor), or the manual pick
}

/** AI image or text analysis. */
export interface ItemAnalysis {
  title: string;                    // "White AirPods Pro case"
  category: Category;
  subcategory: string;              // "wireless earbuds"
  color: string; secondaryColor: string | null;
  brand: string | null; model: string | null;
  material: string | null;          // "plastic", "leather"
  condition: "new" | "good" | "worn" | "damaged";
  estimatedValue: "low" | "medium" | "high";
  features: string[];               // distinctive, visible features
  visibleText: string[];            // OCR: any text/logos visible (names partially masked by the AI: "E*** Y***")
  publicDescription: string;        // 1–2 sentences, safe to show (NO secret detail)
  secretDetail: string | null;      // one detail only the owner would know; NEVER public
  secretQuestion: string | null;    // a question about secretDetail that doesn't reveal it
  keywords: string[];
  urgency: "high" | "normal";       // high = ID card, keys, wallet, medication, laptop
  urgencyReason: string | null;     // "Student ID is needed for the dining hall and library"
  suggestedDropoffPlaceId: string | null;
  confidence: number;               // 0–100, the AI's confidence in the identification
}

/** Non-AI prediction from historical stats for this category + place. */
export interface Prediction {
  claimLikelihood: number;          // 0–100, historical recovery rate
  expectedHoursToClaim: number | null; // historical median
  basis: string;                    // "Based on 38 ID cards found on campus in the last 60 days"
}

export type FoundStatus = "open" | "claim_pending" | "returned" | "expired";
export interface FoundPost {
  id: string; finderId: string;
  analysis: Omit<ItemAnalysis, "secretDetail" | "secretQuestion">;   // public view
  hasSecret: boolean;
  photoUrl: string | null;
  metadata: CaptureMetadata;
  foundPlaceId: string; foundAt: string;
  heldAtPlaceId: string; heldNote: string;      // where it is now
  custody: "with_finder" | "at_desk";           // at_desk if heldAtPlaceId is an official desk
  prediction: Prediction;
  status: FoundStatus;
  returnedTo: string | null; returnedAt: string | null;
  createdAt: string;
  synthetic?: boolean;                          // history records; hidden from the public board
}

export type LostStatus = "open" | "matched" | "returned" | "closed";
export interface LostReport {
  id: string; ownerId: string; itemId: string | null;
  analysis: ItemAnalysis;                        // owner's own (secret included, owner-only)
  lastSeenAt: string | null; lastSeenPlaceId: string | null;
  lastSeenFloor?: number | null; lastSeenRoom?: string | null;
  hasReferencePhoto?: boolean;
  likelyPlaceIds: string[];                      // ranked, from the AI retrace
  status: LostStatus; createdAt: string; resolvedAt: string | null;
  synthetic?: boolean;
}

/** Owned item. LOCAL on the device. */
export interface OwnedItem extends ItemAnalysis { id: string; photoUrl: string | null; }
/** Trail visit. LOCAL on the device. */
export interface TrailVisit { placeId: string; start: string; end: string; floor?: number; note?: string; }
/** Passive item hint. LOCAL on the device (simulated in the demo). */
export interface ItemSignal {
  itemId: string; at: string; placeId: string;
  kind: "bluetooth" | "card_swipe" | "photo_checkin" | "manual"; text: string;
}

export interface MatchBreakdown { visual: number; attributes: number; location: number; time: number; } // each 0–100
export interface Match {
  id: string; foundId: string; lostId: string;
  probability: number;              // 0–100: the chance this is the same physical item (see the probability model)
  breakdown: MatchBreakdown;
  reason: string;                   // 1 sentence from the AI
  status: "suggested" | "notified" | "dismissed" | "confirmed";
  createdAt: string;
}

export interface Claim {
  id: string; foundId: string; claimantId: string; answer: string;
  ai: { verdict: "approve" | "reject" | "unsure"; confidence: number; reason: string; provider: string };
  staff: { decision: "approved" | "rejected"; by: string; at: string; note: string } | null;
  status: "pending_staff" | "approved" | "rejected";
  pickupCode: string | null;        // 4 digits, set when approved
  createdAt: string;
}

export interface Notification {
  id: string; userId: string;
  kind: "match" | "claim_update" | "item_returned" | "desk_intake";
  title: string; body: string;
  foundId: string | null; lostId: string | null; claimId: string | null;
  read: boolean; createdAt: string;
}

export interface RetraceGuess { placeId: string; probability: number; reason: string; floor?: number; }

export type AssistFocus = {kind:'saved'|'report';id:string}
export type AssistOption = AssistFocus & {title:string;status?:LostStatus;createdAt?:string}
export type AssistClaim = {id:string;foundId:string;title:string;status:Claim['status'];pickupCode:string|null;heldAtPlaceId:string}
export interface AssistReport {
  id:string;title:string;status:LostStatus;createdAt:string;resolvedAt:string|null;
  lastSeenAt:string|null;lastSeenPlaceId:string|null;lastSeenFloor:number|null;lastSeenRoom:string|null
}
export interface AssistResponse {
  focus?: AssistFocus;
  options?: AssistOption[];
  report?: AssistReport;
  claims?: AssistClaim[];
  reply: string;                    // ≤ 3 short sentences
  itemId: string | null;
  matches: (Match & { post: FoundPost })[];   // probability >= 50, sorted desc
  retrace: RetraceGuess[];          // top 3; empty if a match >= 80
  suggestLostReport: boolean;
  lostDraft: ItemAnalysis | null;
  provider: string;                 // "groq · llama-…" or "fallback"
}

export interface EngineEvent {      // for the dashboard's live "Match engine" feed
  id: string; at: string;
  kind: "scored" | "notified" | "sweep" | "claim_judged" | "staff_decision" | "provider_fallback";
  text: string;                     // "Scored f_123 against 7 lost reports in 1.8 s · best 93% → notified Elif"
  ms?: number; provider?: string;
}

export interface Stats {
  kpis: {
    lostTotal: number; foundTotal: number; returnedTotal: number;
    recoveryRate: number;           // % of lost reports returned
    medianHoursToReturn: number;
    heldNow: number;                // found items open at desks right now
    activeMatches: number; aiAutoMatchShare: number; // % of returns that began as an engine match
  };
  byCategory: { category: Category; lost: number; found: number; returned: number; recoveryRate: number; medianHoursToReturn: number | null }[];
  byPlace: { placeId: string; lost: number; found: number; heldNow: number }[];
  byHour: number[];                 // 24 buckets, lost reports by hour lost
  byWeekday: number[];              // 7 buckets, Mon..Sun
  daily: { date: string; lost: number; found: number; returned: number }[]; // last 30 days
  aging: { foundId: string; title: string; heldAtPlaceId: string; days: number }[]; // open > 7 days, oldest first
  topFinders: User[];
}

export interface MapPoint {
  lat: number; lng: number;
  kind: "lost" | "found" | "held" | "retrace";
  weight: number; placeId: string; title: string; at: string; id: string;
}
