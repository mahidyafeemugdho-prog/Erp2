import { Notice, UserRole } from '../types';
import { safeGetLocalStorage, safeSetLocalStorage } from './storageHelper';

const STAFF_ROLES: UserRole[] = [
  'super_admin',
  'admin',
  'teacher',
  'accountant',
  'librarian',
  'receptionist',
];

export function getNoticeVersion(notice: Notice): string {
  return notice.updatedAt || notice.createdAt || notice.date || '1';
}

export function sortNoticesNewestFirst(notices: Notice[]): Notice[] {
  return [...notices].sort((a, b) => {
    const timeA = a.updatedAt || a.createdAt || a.date || '';
    const timeB = b.updatedAt || b.createdAt || b.date || '';
    if (timeB !== timeA) {
      return timeB.localeCompare(timeA);
    }
    if (Boolean(b.isImportant) !== Boolean(a.isImportant)) {
      return b.isImportant ? 1 : -1;
    }
    return (b.id || '').localeCompare(a.id || '');
  });
}

export function doesNoticeMatchUser(
  notice: Notice,
  options: { role: UserRole; studentClassName?: string | null }
): boolean {
  if (!notice) return false;
  const { role, studentClassName } = options;

  // Gatekeeper kiosk is an unattended scanner terminal
  if (role === 'gatekeeper') return false;

  const audience = notice.targetAudience || 'All';
  if (audience === 'All') {
    return true;
  }

  if (audience === 'Teachers') {
    return STAFF_ROLES.includes(role);
  }

  if (audience === 'Guardians') {
    return role === 'guardian' || role === 'student' || role === 'super_admin' || role === 'admin';
  }

  if (audience === 'Class') {
    if (role === 'super_admin' || role === 'admin' || role === 'teacher') {
      return true;
    }
    if (role === 'student' || role === 'guardian') {
      if (!notice.targetClass) return true;
      if (!studentClassName) return true;
      return notice.targetClass === studentClassName;
    }
    return false;
  }

  return true;
}

export function buildNoticeReadStorageKey(
  schoolId: string | null | undefined,
  userId: string | null | undefined,
  role: UserRole
): string {
  const safeSchool = (schoolId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeUser = (userId || role || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `smartschool_read_notices_${safeSchool}_${safeUser}`;
}

export function getReadNoticeMap(storageKey: string): Record<string, string> {
  try {
    const raw = safeGetLocalStorage(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
    return {};
  } catch {
    return {};
  }
}

export function markNoticeAsRead(storageKey: string, notice: Notice): Record<string, string> {
  const current = getReadNoticeMap(storageKey);
  const next: Record<string, string> = {
    ...current,
    [notice.id]: getNoticeVersion(notice),
  };
  safeSetLocalStorage(storageKey, JSON.stringify(next));
  return next;
}

export function getUnreadNoticesForUser(
  notices: Notice[],
  readMap: Record<string, string>,
  options: { role: UserRole; studentClassName?: string | null }
): Notice[] {
  const matching = notices.filter((notice) => {
    if (!doesNoticeMatchUser(notice, options)) return false;
    const version = getNoticeVersion(notice);
    return readMap[notice.id] !== version;
  });
  return sortNoticesNewestFirst(matching);
}
