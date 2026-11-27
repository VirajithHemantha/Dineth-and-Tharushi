/**
 * Single source of truth for this wedding invitation.
 * Both the invitation (App.tsx) and the link generator (Admin.tsx) read from here.
 */
export const WEDDING = {
  groomName: "Dineth",
  brideName: "Tharushi",
  monogram: "D & T",

  groomParents: { father: "Mr. Ajith Priyantha", mother: "Mrs. Inosha Sanjeewani" },
  brideParents: { father: "Mr. Rathnasiri Weerasinghe", mother: "Mrs. Chandani Pushpakumari" },

  // Date & time
  dateISO: "2026-12-30T10:00:00+05:30", // countdown target (Sri Lanka time)
  dateDisplay: "2026.12.30",
  dayOfWeek: "WEDNESDAY",
  startTime: "10:00 AM",
  endTime: "05:00 PM",
  poruwaTime: "10:00 AM",

  // Venue
  venueName: "Hotel Queensbury",
  venueCity: "Malabe",
  venueCountry: "Sri Lanka",
  mapsLink: "https://maps.app.goo.gl/ffHyy1NDkVAEsdoz9?g_st=ic",
  mapsEmbed: "https://maps.google.com/maps?q=Hotel%20Queensbury%2C%20Malabe&t=&z=15&ie=UTF8&iwloc=&output=embed",
} as const;

/**
 * Google Apps Script Web App URL (see Code.ts).
 * Deploy Code.ts as a Web App and paste the /exec URL here.
 */
export const SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbx5a2t9h9VPnD8aAdyr4wBtyQAOqjS7UZIJnDkALcybquaDS3jW2fZMR8jaoi972h6C-A/exec";

/* ------------------------------------------------------------------ */
/* Guest name helpers                                                  */
/* ------------------------------------------------------------------ */

export const PREFIXES = ["Mr.", "Mrs.", "Miss", "Mr. & Mrs.", "Family", "Dear"] as const;
export type Prefix = (typeof PREFIXES)[number];

/** Collapse whitespace and trim. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}

/**
 * Combine prefix + name into the display name.
 * "Dear" is a message-style option: it adds nothing to the name,
 * because the greeting already starts with "Dear".
 */
export function buildDisplayName(prefix: Prefix, name: string): string {
  const n = cleanName(name);
  if (!n) return "";
  switch (prefix) {
    case "Family":
      return `${n} and Family`;
    case "Dear":
      return n;
    default:
      return `${prefix} ${n}`;
  }
}

/** Greeting line used in the WhatsApp message. Never produces "Dear Dear …". */
export function buildGreeting(displayName: string): string {
  const withoutDear = displayName.replace(/^dear\s+/i, "");
  return `Dear ${withoutDear} ❤️`;
}

/** {baseURL}/{encoded display name} */
export function buildInviteLink(baseURL: string, displayName: string): string {
  return `${baseURL.replace(/\/+$/, "")}/${encodeURIComponent(displayName)}`;
}

export function buildInviteMessage(displayName: string, link: string): string {
  return `${buildGreeting(displayName)}

With joyful hearts, we warmly invite you to celebrate one of the most special days of our lives as we begin our journey together.

Please view our wedding invitation and all the event details through the link below 🌐:

${link}

Your presence would truly mean the world to us, and we would be honored to celebrate this beautiful moment together.

With love,
❤️ ${WEDDING.groomName} & ${WEDDING.brideName}`;
}

/**
 * Read the guest display name from the URL.
 * Supports the path format (/Mr.%20Sanjaya) and the legacy query format (?p=Mr.&n=Sanjaya).
 */
export function readGuestFromURL(): string {
  const params = new URLSearchParams(window.location.search);
  const legacyName = params.get("n");
  if (legacyName) {
    const legacyPrefix = params.get("p") as Prefix | null;
    return buildDisplayName(legacyPrefix && PREFIXES.includes(legacyPrefix) ? legacyPrefix : "Dear", legacyName);
  }

  const segment = window.location.pathname.replace(/^\/+|\/+$/g, "");
  if (!segment || segment.toLowerCase() === "admin" || segment.includes("/")) return "";
  try {
    return cleanName(decodeURIComponent(segment));
  } catch {
    return "";
  }
}
