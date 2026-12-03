import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSchool } from '../../context/SchoolContext';
import { StorageService } from '../../services/storage';
import { Notice } from '../../types';
import { resolveSchoolDisplayName } from '../../utils/schoolNameResolver';
import {
  buildNoticeReadStorageKey,
  getReadNoticeMap,
  getUnreadNoticesForUser,
  markNoticeAsRead,
} from '../../utils/noticePopupHelper';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Calendar,
  CheckCircle2,
  Megaphone,
  Printer,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

interface NoticeSpotlightModalProps {
  notice: Notice;
  totalCount: number;
  currentIndex: number;
  schoolName: string;
  schoolLogo?: string;
  language: 'bn' | 'en';
  isPreview?: boolean;
  attentionMessage?: string | null;
  onAttemptDismiss?: () => void;
  onAcknowledge: () => void;
  onOpenNoticeBoard?: () => void;
}

const getCategoryBadgeStyle = (category: Notice['category'], isImportant?: boolean) => {
  if (category === 'Emergency' || isImportant) {
    return {
      headerGradient: 'from-rose-600 via-red-600 to-amber-600',
      pillClass: 'bg-rose-100 text-rose-800 border-rose-200',
      labelBn: category === 'Emergency' ? 'জরুরি বিজ্ঞপ্তি' : 'গুরুত্বপূর্ণ নোটিশ',
      labelEn: category === 'Emergency' ? 'Emergency Notice' : 'Important Notice',
    };
  }
  if (category === 'Exam') {
    return {
      headerGradient: 'from-indigo-600 via-violet-600 to-purple-600',
      pillClass: 'bg-purple-100 text-purple-800 border-purple-200',
      labelBn: 'পরীক্ষা সংক্রান্ত নোটিশ',
      labelEn: 'Exam Notice',
    };
  }
  if (category === 'Holiday') {
    return {
      headerGradient: 'from-emerald-600 via-teal-600 to-cyan-600',
      pillClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      labelBn: 'ছুটি সংক্রান্ত নোটিশ',
      labelEn: 'Holiday Notice',
    };
  }
  if (category === 'Academic') {
    return {
      headerGradient: 'from-blue-700 via-blue-600 to-indigo-600',
      pillClass: 'bg-blue-100 text-blue-800 border-blue-200',
      labelBn: 'একাডেমিক নোটিশ',
      labelEn: 'Academic Notice',
    };
  }
  return {
    headerGradient: 'from-slate-800 via-blue-700 to-indigo-700',
    pillClass: 'bg-sky-100 text-sky-800 border-sky-200',
    labelBn: 'প্রাতিষ্ঠানিক নোটিশ',
    labelEn: 'School Notice',
  };
};

const formatAudienceLabel = (notice: Notice, language: 'bn' | 'en') => {
  if (notice.targetAudience === 'Teachers') {
    return language === 'bn' ? 'শিক্ষক ও স্টাফ' : 'Teachers & Staff';
  }
  if (notice.targetAudience === 'Guardians') {
    return language === 'bn' ? 'অভিভাবক ও শিক্ষার্থী' : 'Guardians & Students';
  }
  if (notice.targetAudience === 'Class') {
    return notice.targetClass
      ? language === 'bn'
        ? `শ্রেণি: ${notice.targetClass}`
        : `Class: ${notice.targetClass}`
      : language === 'bn'
      ? 'নির্দিষ্ট শ্রেণি'
      : 'Class Specific';
  }
  return language === 'bn' ? 'সকল শিক্ষক, শিক্ষার্থী ও অভিভাবক' : 'Everyone';
};

export const NoticeSpotlightModal: React.FC<NoticeSpotlightModalProps> = ({
  notice,
  totalCount,
  currentIndex,
  schoolName,
  schoolLogo,
  language,
  isPreview = false,
  attentionMessage,
  onAttemptDismiss,
  onAcknowledge,
  onOpenNoticeBoard,
}) => {
  const style = getCategoryBadgeStyle(notice.category, notice.isImportant);
  const remaining = Math.max(0, totalCount - (currentIndex + 1));

  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-md print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notice-spotlight-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (isPreview) {
            onAcknowledge();
          } else {
            onAttemptDismiss?.();
          }
        }
      }}
    >
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Spotlight Banner */}
        <div className={`bg-gradient-to-r ${style.headerGradient} px-5 py-4 sm:px-6 sm:py-5 text-white`}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {schoolLogo ? (
                <img
                  src={schoolLogo}
                  alt={schoolName}
                  className="w-11 h-11 rounded-2xl object-cover bg-white/95 p-1 shadow-md shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-inner">
                  <Megaphone className="w-5 h-5 text-white" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-extrabold tracking-wide uppercase">
                    <BellRing className="w-3 h-3 animate-pulse" />
                    <span>{language === 'bn' ? style.labelBn : style.labelEn}</span>
                  </span>
                  {totalCount > 1 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-950/30 text-[11px] font-bold">
                      <Sparkles className="w-3 h-3" />
                      <span>
                        {language === 'bn'
                          ? `নোটিশ ${currentIndex + 1} / ${totalCount}`
                          : `Notice ${currentIndex + 1} of ${totalCount}`}
                      </span>
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-bold text-white/95 truncate mt-1">
                  {schoolName}
                </p>
              </div>
            </div>

            {isPreview && (
              <button
                type="button"
                onClick={onAcknowledge}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Instruction Strip */}
        <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200/80 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-amber-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {isPreview
                ? language === 'bn'
                  ? 'পপ-আপ প্রিভিউ: ব্যবহারকারীরা লগইন বা কাজ করার আগে এই নোটিশটি দেখবেন।'
                  : 'Popup Preview: All targeted users will see this notice first before other work.'
                : language === 'bn'
                ? 'অনুগ্রহ করে প্রথমে নিচের নোটিশটি ভালোভাবে পড়ুন, তারপর মূল কাজে প্রবেশ করুন।'
                : 'Please read this notice carefully before continuing to your workspace.'}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Meta Badges */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className={`px-2.5 py-1 rounded-lg border font-bold ${style.pillClass}`}>
              {notice.category}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>{formatAudienceLabel(notice, language)}</span>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>{notice.date}</span>
            </span>
            {notice.author && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                <span>{notice.author}</span>
              </span>
            )}
          </div>

          {/* Notice Title */}
          <h2
            id="notice-spotlight-title"
            className="text-lg sm:text-xl font-black text-slate-900 leading-snug"
          >
            {notice.title}
          </h2>

          {/* Notice Full Content */}
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/90 text-sm text-slate-800 leading-relaxed whitespace-pre-line shadow-inner">
            {notice.content}
          </div>

          {attentionMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{attentionMessage}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 sm:px-6 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{language === 'bn' ? 'প্রিন্ট করুন' : 'Print'}</span>
            </button>
            {onOpenNoticeBoard && !isPreview && remaining === 0 && (
              <button
                type="button"
                onClick={onOpenNoticeBoard}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <span>{language === 'bn' ? 'নোটিশ বোর্ডে যান' : 'Notice Board'}</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onAcknowledge}
            className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r ${style.headerGradient} hover:opacity-95 text-white text-xs sm:text-sm font-black shadow-lg transition-all cursor-pointer ${
              attentionMessage ? 'ring-4 ring-rose-300 animate-pulse' : ''
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {isPreview
                ? language === 'bn'
                  ? 'প্রিভিউ বন্ধ করুন'
                  : 'Close Preview'
                : remaining > 0
                ? language === 'bn'
                  ? `নোটিশটি পড়েছি — পরবর্তী নোটিশ (${remaining}টি বাকি)`
                  : `I Have Read — Next Notice (${remaining} left)`
                : language === 'bn'
                ? 'নোটিশটি পড়েছি — মূল কাজে যান'
                : 'I Have Read — Continue'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface NoticePopupGateProps {
  activeTab?: string;
  onNavigate?: (tab: string) => void;
}

export const NoticePopupGate: React.FC<NoticePopupGateProps> = ({ activeTab, onNavigate }) => {
  const { isAuthenticated, activeRole, currentUser, saasSession } = useAuth();
  const { schoolProfile } = useSchool();
  const { language } = useLanguage();

  const [notices, setNotices] = useState<Notice[]>(() => StorageService.getNotices());
  const [readTick, setReadTick] = useState(0);
  const [attentionMessage, setAttentionMessage] = useState<string | null>(null);

  const schoolId = saasSession?.school?.schoolId || schoolProfile?.id || 'default';
  const userIdentity = currentUser?.authUid || currentUser?.id || currentUser?.email || activeRole;
  const storageKey = useMemo(
    () => buildNoticeReadStorageKey(schoolId, userIdentity, activeRole),
    [schoolId, userIdentity, activeRole]
  );

  // Refresh notices whenever local changes or cloud sync happens
  useEffect(() => {
    const syncNotices = () => {
      setNotices(StorageService.getNotices());
      setReadTick((n) => n + 1);
    };
    syncNotices();
    window.addEventListener('school_notices_updated', syncNotices);
    window.addEventListener('school_cloud_data_synced', syncNotices);
    window.addEventListener('storage', syncNotices);
    return () => {
      window.removeEventListener('school_notices_updated', syncNotices);
      window.removeEventListener('school_cloud_data_synced', syncNotices);
      window.removeEventListener('storage', syncNotices);
    };
  }, [schoolId, activeRole, userIdentity]);

  // Resolve student's class name if logged in as student or guardian
  const studentClassName = useMemo(() => {
    if (activeRole !== 'student' && activeRole !== 'guardian') return null;
    const students = StorageService.getStudents();
    const match = students.find((s) => {
      if (currentUser?.linkedStudentId && (s.id === currentUser.linkedStudentId || s.studentId === currentUser.linkedStudentId)) {
        return true;
      }
      if (currentUser?.email && s.email && s.email.toLowerCase() === currentUser.email.toLowerCase()) {
        return true;
      }
      if (currentUser?.phone && (s.phone === currentUser.phone || s.guardianPhone === currentUser.phone)) {
        return true;
      }
      return false;
    });
    return match?.className || null;
  }, [activeRole, currentUser, notices, readTick]);

  const unreadNotices = useMemo(() => {
    if (!isAuthenticated) return [];
    if (activeRole === 'gatekeeper' || currentUser?.permissions?.onlyQrAttendanceKiosk) return [];
    if (activeRole === 'master_admin' && activeTab === 'master_portal') return [];
    const readMap = getReadNoticeMap(storageKey);
    return getUnreadNoticesForUser(notices, readMap, {
      role: activeRole,
      studentClassName,
    });
  }, [isAuthenticated, activeRole, currentUser, activeTab, notices, storageKey, studentClassName, readTick]);

  const activeNotice = unreadNotices[0] || null;

  // Block Escape key dismissal while an unread notice popup is active
  useEffect(() => {
    if (!activeNotice) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setAttentionMessage(
          language === 'bn'
            ? 'আগে নোটিশটি সম্পূর্ণ পড়ুন, তারপর "নোটিশটি পড়েছি" বাটনে ক্লিক করুন।'
            : 'Please read the notice first and click "I Have Read" to continue.'
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeNotice, language]);

  const handleAcknowledge = useCallback(() => {
    if (!activeNotice) return;
    markNoticeAsRead(storageKey, activeNotice);
    setAttentionMessage(null);
    setReadTick((n) => n + 1);
  }, [activeNotice, storageKey]);

  const handleOpenNoticeBoard = useCallback(() => {
    if (!activeNotice) return;
    markNoticeAsRead(storageKey, activeNotice);
    setAttentionMessage(null);
    setReadTick((n) => n + 1);
    onNavigate?.('notices');
  }, [activeNotice, storageKey, onNavigate]);

  if (!activeNotice) {
    return null;
  }

  const schoolName = resolveSchoolDisplayName(
    schoolProfile,
    saasSession?.school,
    language === 'bn' ? 'bn' : 'en'
  );

  const canGoToNoticeBoard =
    Boolean(onNavigate) &&
    activeRole !== 'student' &&
    activeRole !== 'guardian' &&
    activeTab !== 'notices';

  return (
    <NoticeSpotlightModal
      notice={activeNotice}
      totalCount={unreadNotices.length}
      currentIndex={0}
      schoolName={schoolName}
      schoolLogo={schoolProfile?.logoUrl}
      language={language === 'bn' ? 'bn' : 'en'}
      attentionMessage={attentionMessage}
      onAttemptDismiss={() =>
        setAttentionMessage(
          language === 'bn'
            ? 'নোটিশটি না পড়ে বন্ধ করা যাবে না। পড়ে নিচের বাটনে ক্লিক করুন।'
            : 'Please read the notice first and click the confirm button below.'
        )
      }
      onAcknowledge={handleAcknowledge}
      onOpenNoticeBoard={canGoToNoticeBoard ? handleOpenNoticeBoard : undefined}
    />
  );
};
