// A reviewer "session": the reviewer's name and the reviewer key, kept for this browser tab only (sessionStorage), so closing the tab
// signs out. AskAti has no user accounts or roles, so the shared reviewer key (ADMIN_API_KEY on the server) is the authorization; the
// server re-checks it on every change. Anyone without it can still read every verification status.

const NAME = 'askati_reviewer_name';
const KEY = 'askati_reviewer_key';

export interface ReviewerSession {
  name: string;
  key: string;
}

export function getReviewer(): ReviewerSession | null {
  try {
    const name = sessionStorage.getItem(NAME);
    const key = sessionStorage.getItem(KEY);
    return name && key ? { name, key } : null;
  } catch {
    return null;
  }
}

export function setReviewer(session: ReviewerSession) {
  try {
    sessionStorage.setItem(NAME, session.name);
    sessionStorage.setItem(KEY, session.key);
  } catch {
    // Storage blocked: the session just will not survive a reload.
  }
}

export function clearReviewer() {
  try {
    sessionStorage.removeItem(NAME);
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}
