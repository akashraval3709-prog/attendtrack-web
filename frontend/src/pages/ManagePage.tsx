import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  GraduationCap,
  ListTodo,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TrackableCategory, TrackableItem } from '../types';
import { TrackableModal } from '../components/Modals';

export function ManagePage() {
  const { trackables, toggleArchiveTrackable, deleteTrackable } = useApp();
  const [tab, setTab] = useState<TrackableCategory>('LECTURE');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TrackableItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TrackableItem | null>(null);

  const itemsInTab = trackables.filter((t) => t.category === tab);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab('LECTURE')}
          className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 border transition ${
            tab === 'LECTURE'
              ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
              : 'bg-white text-[#475569] border-slate-200 hover:bg-slate-50'
          }`}
        >
          <GraduationCap className="w-4 h-4 shrink-0" />
          <span className="truncate">Lectures / Subjects</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('FIXED_TASK')}
          className={`min-h-[44px] px-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 border transition ${
            tab === 'FIXED_TASK'
              ? 'bg-teal-600 text-white border-teal-600'
              : 'bg-white text-[#475569] border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ListTodo className="w-4 h-4 shrink-0" />
          <span className="truncate">Fixed Tasks</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          setEditingItem(null);
          setModalOpen(true);
        }}
        className={`w-full min-h-[48px] rounded-2xl text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition ${
          tab === 'LECTURE'
            ? 'bg-[#4F46E5] hover:bg-indigo-700'
            : 'bg-teal-600 hover:bg-teal-700'
        }`}
      >
        <Plus className="w-5 h-5" />
        <span>{tab === 'LECTURE' ? 'Add College Subject' : 'Add Fixed Task'}</span>
      </button>

      {itemsInTab.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center">
          <h3 className="font-semibold text-[#0F172A]">
            {tab === 'LECTURE' ? 'No subjects yet' : 'No fixed tasks yet'}
          </h3>
          <p className="text-sm text-[#475569] mt-1">
            {tab === 'LECTURE'
              ? 'Add your own college subjects. Nothing is added by default.'
              : 'Add your own fixed tasks like Learning Tracker or CMAT.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {itemsInTab.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-4 flex items-center justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-base text-[#0F172A] truncate">
                    {item.name}
                  </h4>
                  {!item.is_active && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#475569] text-[11px] font-medium shrink-0">
                      Archived
                    </span>
                  )}
                </div>
                {item.code_or_tag && (
                  <p className="text-xs text-[#475569] truncate mt-0.5">{item.code_or_tag}</p>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(item);
                    setModalOpen(true);
                  }}
                  aria-label={`Edit ${item.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleArchiveTrackable(item)}
                  aria-label={item.is_active ? `Archive ${item.name}` : `Restore ${item.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-slate-100"
                >
                  {item.is_active ? (
                    <Archive className="w-4 h-4" />
                  ) : (
                    <ArchiveRestore className="w-4 h-4 text-[#4F46E5]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(item)}
                  aria-label={`Delete ${item.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#DC2626] hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <TrackableModal
        isOpen={modalOpen}
        initialCategory={tab}
        editingItem={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
      />

      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl shadow-xl p-5 safe-bottom">
            <h3 className="font-bold text-lg text-[#0F172A]">Delete &ldquo;{confirmDelete.name}&rdquo;?</h3>
            <p className="text-sm text-[#475569] mt-1.5">
              Past daily records stay in your reports, or you can Archive instead to hide it from
              daily entry.
            </p>
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 font-medium text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  void deleteTrackable(target);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#DC2626] text-white font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
