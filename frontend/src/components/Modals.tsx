import { useEffect, useState } from 'react';
import { LogOut, X } from 'lucide-react';
import type { TrackableCategory, TrackableItem } from '../types';
import { useApp } from '../context/AppContext';

interface TrackableModalProps {
  isOpen: boolean;
  initialCategory: TrackableCategory;
  editingItem: TrackableItem | null;
  onClose: () => void;
}

export function TrackableModal({
  isOpen,
  initialCategory,
  editingItem,
  onClose,
}: TrackableModalProps) {
  const { addTrackable, editTrackable, showToast } = useApp();
  const [name, setName] = useState('');
  const [codeOrTag, setCodeOrTag] = useState('');
  const [category, setCategory] = useState<TrackableCategory>(initialCategory);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingItem) {
      setName(editingItem.name);
      setCodeOrTag(editingItem.code_or_tag);
      setCategory(editingItem.category);
    } else {
      setName('');
      setCodeOrTag('');
      setCategory(initialCategory);
    }
  }, [isOpen, editingItem, initialCategory]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      if (editingItem) {
        await editTrackable(editingItem, trimmed, codeOrTag.trim());
      } else {
        await addTrackable(trimmed, category, codeOrTag.trim());
      }
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save item.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-xl p-5 safe-bottom">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-[#0F172A] truncate">
            {editingItem
              ? `Edit ${editingItem.category === 'LECTURE' ? 'Subject' : 'Fixed Task'}`
              : `Add ${category === 'LECTURE' ? 'Subject' : 'Fixed Task'}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingItem && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCategory('LECTURE')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm border transition ${
                  category === 'LECTURE'
                    ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                    : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-slate-100'
                }`}
              >
                College Lecture
              </button>
              <button
                type="button"
                onClick={() => setCategory('FIXED_TASK')}
                className={`min-h-[44px] rounded-xl font-semibold text-sm border transition ${
                  category === 'FIXED_TASK'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-slate-50 text-[#475569] border-slate-200 hover:bg-slate-100'
                }`}
              >
                Fixed Task
              </button>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#475569] mb-1">
              {category === 'LECTURE' ? 'Subject Name' : 'Fixed Task Name'}
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                category === 'LECTURE'
                  ? 'e.g., Data Structures'
                  : 'e.g., CMAT Quant / Learning Tracker'
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#475569] mb-1">
              Short Code / Tag (optional)
            </label>
            <input
              type="text"
              maxLength={30}
              value={codeOrTag}
              onChange={(e) => setCodeOrTag(e.target.value)}
              placeholder={category === 'LECTURE' ? 'e.g., CS-301' : 'e.g., CMAT / Daily'}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2.5 text-base text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 font-medium text-[#475569] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !name.trim()}
              className="flex-1 min-h-[44px] rounded-xl bg-[#4F46E5] text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AccountModal({ isOpen, onClose }: AccountModalProps) {
  const { user, updateTargetPercent, logout } = useApp();
  const [goal, setGoal] = useState(user?.target_percent ?? 75);

  useEffect(() => {
    if (isOpen && user) {
      setGoal(user.target_percent);
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleSave = async () => {
    await updateTargetPercent(goal);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-xl p-5 safe-bottom">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-[#0F172A]">Account & Goal</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 mb-4">
          <p className="font-semibold text-[#0F172A] truncate">{user.display_name}</p>
          <p className="text-sm text-[#475569] truncate">{user.email}</p>
        </div>

        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="goal-range" className="text-sm font-medium text-[#475569]">
              Minimum Attendance Goal
            </label>
            <span className="text-sm font-bold text-[#4F46E5]">{goal}%</span>
          </div>
          <input
            id="goal-range"
            type="range"
            min={50}
            max={95}
            step={5}
            value={goal}
            onChange={(e) => setGoal(Number(e.target.value))}
            className="w-full accent-[#4F46E5] min-h-[44px]"
          />
          <div className="flex justify-between text-xs text-[#475569]">
            <span>50%</span>
            <span>75% (Default)</span>
            <span>95%</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className="w-full min-h-[44px] rounded-xl bg-[#4F46E5] text-white font-semibold hover:bg-indigo-700"
          >
            Save Goal
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="w-full min-h-[44px] rounded-xl border border-red-200 bg-red-50 text-[#DC2626] font-semibold flex items-center justify-center gap-2 hover:bg-red-100"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
