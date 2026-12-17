// The approved WhatsApp templates an admin can choose from. Safe to use in the browser.
export type MessageKey = "video" | "poster";

export const MESSAGES: Record<MessageKey, { label: string; templateId: string; templateName: string; media: "video" | "image"; maxMb: number; accept: string; mediaRow: number }> = {
  video: { label: "Video", templateId: "3211714385690229", templateName: "qiraat_s5_registration_announcement", media: "video", maxMb: 16, accept: "video/mp4", mediaRow: 1 },
  poster: { label: "Poster", templateId: "2307459930110587", templateName: "qiraat_s5_registration_poster", media: "image", maxMb: 5, accept: "image/jpeg,image/png", mediaRow: 2 },
};

// Plain-English reasons for the common ways a message is not delivered.
const REASONS: Record<number, string> = {
  130472: "Meta did not deliver it: this person is in one of Meta's tests and gets no marketing messages",
  131026: "Could not be delivered: the number may not be on WhatsApp, or their WhatsApp is out of date",
  131042: "There is a payment problem with the WhatsApp account",
  131049: "Meta held it back: it limits how many marketing messages each person gets. Wait at least a day before trying again",
  131050: "This person has stopped marketing messages from us",
};
export const failureReason = (code: number | null, message: string | null) => (code !== null && REASONS[code] ? `${REASONS[code]} (${code})` : [code, message].filter((x) => x !== null).join(": "));

export const isMessageKey = (v: unknown): v is MessageKey => v === "video" || v === "poster";
export const messageLabel = (templateName: string) => Object.values(MESSAGES).find((m) => m.templateName === templateName)?.label ?? templateName;
