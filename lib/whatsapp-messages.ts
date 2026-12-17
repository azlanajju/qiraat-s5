// The approved WhatsApp templates an admin can choose from. Safe to use in the browser.
export type MessageKey = "video" | "poster";

export const MESSAGES: Record<MessageKey, { label: string; templateId: string; templateName: string; media: "video" | "image"; maxMb: number; accept: string; mediaRow: number }> = {
  video: { label: "Video", templateId: "3211714385690229", templateName: "qiraat_s5_registration_announcement", media: "video", maxMb: 16, accept: "video/mp4", mediaRow: 1 },
  poster: { label: "Poster", templateId: "2307459930110587", templateName: "qiraat_s5_registration_poster", media: "image", maxMb: 5, accept: "image/jpeg,image/png", mediaRow: 2 },
};

export const isMessageKey = (v: unknown): v is MessageKey => v === "video" || v === "poster";
export const messageLabel = (templateName: string) => Object.values(MESSAGES).find((m) => m.templateName === templateName)?.label ?? templateName;
