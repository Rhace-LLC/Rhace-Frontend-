/**
 * Floors are stored as a bare code ("2") but older plans hold full names
 * ("Floor 2", "Ground Floor"). Display and input both go through here so
 * the "Floor" prefix is applied exactly once.
 */

/** "Floor 2" / "floor  2" → "2"; anything else is returned trimmed. */
export function floorCode(value: string | null | undefined): string {
  const trimmed = String(value ?? '').trim();
  const match = /^floor\s+(\S.*)$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

/** Human label: "2" → "Floor 2"; "Floor 2", "Ground Floor", "Basement" stay as they are. */
export function formatFloor(value: string | null | undefined, fallback = ''): string {
  const code = floorCode(value);
  if (!code) return fallback;
  // Short codes without any letters-only name ("2", "1A", "-1", "B2") get the prefix.
  if (/^[-+]?\d+[a-z]?$/i.test(code) || /^[a-z]\d+$/i.test(code)) return `Floor ${code}`;
  return code;
}
