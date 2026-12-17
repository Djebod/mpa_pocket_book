/**
 * Status member: "aktif" atau "nonaktif". Kosong (data lama sebelum ada
 * kolom status) dianggap aktif. Dipakai bersama oleh server & browser.
 */
export const MEMBER_ACTIVE = "aktif";
export const MEMBER_INACTIVE = "nonaktif";

export function isMemberActive(member) {
  return String(member?.status || "").trim().toLowerCase() !== MEMBER_INACTIVE;
}

/** Nama untuk pilihan dropdown; member nonaktif diberi keterangan. */
export function memberOptionLabel(member) {
  return isMemberActive(member) ? member.name : `${member.name} (nonaktif)`;
}
