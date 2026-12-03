import { describe, it, expect, beforeEach } from 'vitest';
import { Notice } from '../../types';
import {
  buildNoticeReadStorageKey,
  doesNoticeMatchUser,
  getReadNoticeMap,
  getUnreadNoticesForUser,
  markNoticeAsRead,
} from '../noticePopupHelper';

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(globalThis, 'localStorage', {
  value: localStorageMock,
  configurable: true,
});

const baseNotice: Notice = {
  id: 'not_1',
  title: 'School Holiday Notice',
  content: 'School remains closed tomorrow.',
  date: '2026-12-03',
  category: 'Holiday',
  targetAudience: 'All',
  author: 'Principal',
  isImportant: true,
  createdAt: '2026-12-03T10:00:00.000Z',
};

describe('noticePopupHelper', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  it('matches targetAudience correctly across roles and classes', () => {
    expect(doesNoticeMatchUser(baseNotice, { role: 'student', studentClassName: 'Class 5' })).toBe(true);
    expect(doesNoticeMatchUser(baseNotice, { role: 'gatekeeper' })).toBe(false);

    const teachersOnly: Notice = { ...baseNotice, id: 'not_2', targetAudience: 'Teachers' };
    expect(doesNoticeMatchUser(teachersOnly, { role: 'teacher' })).toBe(true);
    expect(doesNoticeMatchUser(teachersOnly, { role: 'student' })).toBe(false);

    const classFiveOnly: Notice = {
      ...baseNotice,
      id: 'not_3',
      targetAudience: 'Class',
      targetClass: 'Class 5',
    };
    expect(doesNoticeMatchUser(classFiveOnly, { role: 'student', studentClassName: 'Class 5' })).toBe(true);
    expect(doesNoticeMatchUser(classFiveOnly, { role: 'student', studentClassName: 'Class 8' })).toBe(false);
    expect(doesNoticeMatchUser(classFiveOnly, { role: 'teacher' })).toBe(true);
  });

  it('tracks read status per user and re-prompts if the notice is edited', () => {
    const keyTeacher = buildNoticeReadStorageKey('SCH001', 'uid_teacher_1', 'teacher');
    const keyStudent = buildNoticeReadStorageKey('SCH001', 'uid_student_1', 'student');

    const unreadBefore = getUnreadNoticesForUser([baseNotice], getReadNoticeMap(keyTeacher), {
      role: 'teacher',
    });
    expect(unreadBefore).toHaveLength(1);

    markNoticeAsRead(keyTeacher, baseNotice);
    const unreadAfterRead = getUnreadNoticesForUser([baseNotice], getReadNoticeMap(keyTeacher), {
      role: 'teacher',
    });
    expect(unreadAfterRead).toHaveLength(0);

    // Student on same device still sees it unread
    const studentUnread = getUnreadNoticesForUser([baseNotice], getReadNoticeMap(keyStudent), {
      role: 'student',
    });
    expect(studentUnread).toHaveLength(1);

    // Editing the notice updates updatedAt, so teacher sees the updated notice popup again
    const editedNotice: Notice = {
      ...baseNotice,
      title: 'Updated Holiday Notice',
      updatedAt: '2026-12-03T11:00:00.000Z',
    };
    const unreadAfterEdit = getUnreadNoticesForUser([editedNotice], getReadNoticeMap(keyTeacher), {
      role: 'teacher',
    });
    expect(unreadAfterEdit).toHaveLength(1);
    expect(unreadAfterEdit[0].title).toBe('Updated Holiday Notice');
  });

  it('sorts newest published notices first', () => {
    const older: Notice = {
      ...baseNotice,
      id: 'not_old',
      createdAt: '2026-12-01T09:00:00.000Z',
    };
    const newer: Notice = {
      ...baseNotice,
      id: 'not_new',
      createdAt: '2026-12-03T12:00:00.000Z',
    };

    const unread = getUnreadNoticesForUser([older, newer], {}, { role: 'super_admin' });
    expect(unread.map((n) => n.id)).toEqual(['not_new', 'not_old']);
  });
});
