export const fmtNum = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-PK");
export const fmtMoney = (n: number | null | undefined, cur = "PKR") =>
  n === null || n === undefined ? "—" : `${cur} ${n.toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const fmtDate = (s?: string | null) =>
  s ? new Date(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Karachi" }) : "—";
export const fmtDateTime = (s?: string | null) =>
  s ? new Date(s).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }) : "—";
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export const waLink = (num: string, text?: string) =>
  `https://wa.me/${num.replace(/[^\d]/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
export const STATUSES = ["Pending", "Confirmed", "In Production", "Ready for Delivery", "Delivered", "Cancelled"] as const;
