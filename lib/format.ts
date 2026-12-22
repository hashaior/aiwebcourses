const shekels = new Intl.NumberFormat("he-IL", {
  style: "currency",
  currency: "ILS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export const formatPrice = (agorot: number) => shekels.format(agorot / 100);

/** "499" or "499.90" (shekels) to agorot. null for empty; undefined when invalid. */
export function parsePrice(input: string): number | null | undefined {
  const value = input.replace(/[₪,\s]/g, "");
  if (!value) return null;
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(value)) return undefined;
  return Math.round(Number(value) * 100);
}

export function formatDuration(seconds: number | null): string {
  if (!seconds) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = String(Math.floor(seconds % 60)).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** "12:30" or "1:02:03" to seconds. null for empty; undefined when invalid. */
export function parseDuration(input: string): number | null | undefined {
  const value = input.trim();
  if (!value) return null;
  if (!/^(\d{1,2}:)?\d{1,3}:[0-5]\d$/.test(value)) return undefined;
  return value.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

const dates = new Intl.DateTimeFormat("he-IL", { dateStyle: "medium", timeZone: "Asia/Jerusalem" });
export const formatDate = (iso: string) => dates.format(new Date(iso));

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const lessonCount = (n: number) => (n === 1 ? "שיעור אחד" : `${n} שיעורים`);
