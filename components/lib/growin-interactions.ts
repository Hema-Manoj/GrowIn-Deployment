export async function addBookmark(slug: string) { return { bookmarks: 0, bookmarked: true }; }
export async function removeBookmark(slug: string) { return { bookmarks: 0, bookmarked: false }; }
export function readStoredIds(key: string): string[] { return []; }
export function setStoredIdPresence(key: string, id: string, present: boolean) {}
export function copyToClipboard(text: string) {}
export async function submitReaction(threadId: string, reaction: string, active: boolean) { return { likes: 0, insights: 0, liked: false, insightful: false }; }
