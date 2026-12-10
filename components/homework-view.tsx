"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import {
  createHomeworkItem,
  deleteHomeworkItem,
  fetchHomeworkItems,
  formatDueDate,
  getHomeworkStatus,
  HOMEWORK_SUBJECTS,
  OTHER_SUBJECT_OPTION,
  readHomeworkItems,
  updateHomeworkItem,
  writeHomeworkItems,
  type HomeworkItem,
  type HomeworkStatusTone,
} from "@/lib/homework-store";

type HomeworkViewProps = {
  onBack: () => void;
};

const TONE_CLASS: Record<HomeworkStatusTone, string> = {
  done: "border-emerald-400/40 bg-emerald-400/15 text-emerald-200",
  upcoming: "border-cyan-400/35 bg-cyan-400/15 text-cyan-100",
  today: "border-amber-400/45 bg-amber-400/20 text-amber-100",
  overdue: "border-rose-400/45 bg-rose-500/20 text-rose-200",
};

const PRESET_SET = new Set<string>(HOMEWORK_SUBJECTS.filter((s) => s !== OTHER_SUBJECT_OPTION));

export function HomeworkView({ onBack }: HomeworkViewProps) {
  const [items, setItems] = useState<HomeworkItem[]>(() => readHomeworkItems());
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subjectChoice, setSubjectChoice] = useState<string>(HOMEWORK_SUBJECTS[0]);
  const [customSubject, setCustomSubject] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [details, setDetails] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editSubjectChoice, setEditSubjectChoice] = useState<string>(HOMEWORK_SUBJECTS[0]);
  const [editCustomSubject, setEditCustomSubject] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDetails, setEditDetails] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const selected = items.find((item) => item.id === selectedId) ?? null;

  useEffect(() => {
    let active = true;
    void fetchHomeworkItems()
      .then((serverItems) => {
        if (active) setItems(serverItems);
      })
      .catch(() => {
        // keep cached localStorage items if offline
      });
    return () => {
      active = false;
    };
  }, []);

  function persist(next: HomeworkItem[]) {
    setItems(next);
    writeHomeworkItems(next);
  }

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const resolvedSubject =
      subjectChoice === OTHER_SUBJECT_OPTION ? customSubject.trim() : subjectChoice;

    if (!trimmedTitle) {
      setFormError("ใส่ชื่องานก่อนบันทึก");
      return;
    }
    if (!resolvedSubject) {
      setFormError("ระบุชื่อวิชาก่อนบันทึก");
      return;
    }
    if (!dueDate) {
      setFormError("เลือกวันที่ส่งก่อนบันทึก");
      return;
    }

    try {
      const created = await createHomeworkItem({
        title: trimmedTitle,
        subject: resolvedSubject,
        dueDate,
        details: details.trim(),
      });
      persist([created, ...items]);
      setTitle("");
      setSubjectChoice(HOMEWORK_SUBJECTS[0]);
      setCustomSubject("");
      setDueDate("");
      setDetails("");
      setFormError(null);
      setFormOpen(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "บันทึกส่งงานไม่สำเร็จ");
    }
  }

  async function toggleSubmitted(id: string) {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    const nextSubmitted = !target.submitted;
    persist(
      items.map((item) => (item.id === id ? { ...item, submitted: nextSubmitted } : item)),
    );
    try {
      const updated = await updateHomeworkItem(id, { submitted: nextSubmitted });
      persist(items.map((item) => (item.id === id ? updated : item)));
    } catch {
      // revert on failure
      persist(items);
    }
  }

  function openDetail(item: HomeworkItem) {
    setSelectedId(item.id);
    setEditing(false);
    setEditError(null);
  }

  function startEdit(item: HomeworkItem) {
    setEditTitle(item.title);
    if (PRESET_SET.has(item.subject)) {
      setEditSubjectChoice(item.subject);
      setEditCustomSubject("");
    } else {
      setEditSubjectChoice(OTHER_SUBJECT_OPTION);
      setEditCustomSubject(item.subject);
    }
    setEditDueDate(item.dueDate);
    setEditDetails(item.details);
    setEditError(null);
    setEditing(true);
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;

    const trimmedTitle = editTitle.trim();
    const resolvedSubject =
      editSubjectChoice === OTHER_SUBJECT_OPTION ? editCustomSubject.trim() : editSubjectChoice;

    if (!trimmedTitle) {
      setEditError("ใส่ชื่องานก่อนบันทึก");
      return;
    }
    if (!resolvedSubject) {
      setEditError("ระบุชื่อวิชาก่อนบันทึก");
      return;
    }
    if (!editDueDate) {
      setEditError("เลือกวันที่ส่งก่อนบันทึก");
      return;
    }

    try {
      const updated = await updateHomeworkItem(selected.id, {
        title: trimmedTitle,
        subject: resolvedSubject,
        dueDate: editDueDate,
        details: editDetails.trim(),
      });
      persist(items.map((item) => (item.id === selected.id ? updated : item)));
      setEditing(false);
      setEditError(null);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : "แก้ไขรายการงานไม่สำเร็จ");
    }
  }

  async function handleDelete(item: HomeworkItem) {
    const confirmed = window.confirm(`ลบงาน "${item.title}"?`);
    if (!confirmed) return;
    try {
      await deleteHomeworkItem(item.id);
      persist(items.filter((entry) => entry.id !== item.id));
      if (selectedId === item.id) {
        setSelectedId(null);
        setEditing(false);
      }
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : "ลบรายการงานไม่สำเร็จ");
    }
  }

  if (selected) {
    const status = getHomeworkStatus(selected.dueDate, selected.submitted);
    return (
      <section aria-label="รายละเอียดงาน" className="pt-3 pb-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-white"
            aria-label="กลับรายการบันทึกส่งงาน"
            onClick={() => {
              setSelectedId(null);
              setEditing(false);
            }}
          >
            <BackIcon />
          </button>
          <h2 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold text-white">
            รายละเอียดงาน
          </h2>
          <div className="h-10 w-10 shrink-0" aria-hidden="true" />
        </div>

        {editing ? (
          <form
            className="mt-4 flex flex-col gap-3 rounded-3xl border border-cyan-400/35 bg-[#0c1830] p-4"
            onSubmit={handleSaveEdit}
          >
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
              วิชา
              <select
                value={editSubjectChoice}
                onChange={(e) => setEditSubjectChoice(e.target.value)}
                className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              >
                {HOMEWORK_SUBJECTS.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </label>
            {editSubjectChoice === OTHER_SUBJECT_OPTION ? (
              <input
                value={editCustomSubject}
                onChange={(e) => setEditCustomSubject(e.target.value)}
                className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
                placeholder="พิมพ์ชื่อวิชา"
                autoComplete="off"
              />
            ) : null}
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
              ชื่องาน
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
                autoComplete="off"
              />
            </label>
            <div className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
              <span>วันที่ส่ง</span>
              <ThaiDatePicker value={editDueDate} onChange={setEditDueDate} />
            </div>
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
              รายละเอียดงาน
              <textarea
                value={editDetails}
                onChange={(e) => setEditDetails(e.target.value)}
                rows={3}
                className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-2.5 text-sm font-medium text-white"
              />
            </label>
            {editError ? (
              <p role="alert" className="text-xs font-semibold text-warn">
                {editError}
              </p>
            ) : null}
            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                className="min-h-11 flex-1 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-sm font-semibold text-[#041018]"
              >
                บันทึก
              </button>
              <button
                type="button"
                className="min-h-11 rounded-full border border-white/15 px-4 text-sm font-semibold text-slate-300"
                onClick={() => setEditing(false)}
              >
                ยกเลิก
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 rounded-3xl border border-white/10 bg-[#0c1830] p-5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-base font-bold leading-snug text-white">{selected.title}</h3>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASS[status.tone]}`}
              >
                {status.label}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
              <span className="rounded-full bg-white/5 px-3 py-1">{selected.subject}</span>
              <span className="rounded-full bg-white/5 px-3 py-1">
                ส่ง {formatDueDate(selected.dueDate)}
              </span>
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-[#07111f] p-3.5">
              <p className="text-xs font-semibold text-slate-400">รายละเอียดงาน</p>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-white">
                {selected.details || "-"}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-2">
              <button
                type="button"
                className={`flex min-h-11 w-full items-center justify-center rounded-full px-1 text-xs font-semibold ${
                  selected.submitted
                    ? "border border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                    : "bg-gradient-to-r from-emerald-500 to-teal-400 text-[#041018]"
                }`}
                onClick={() => toggleSubmitted(selected.id)}
              >
                {selected.submitted ? "ส่งแล้ว ✓" : "ส่งแล้ว"}
              </button>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-center rounded-full border border-cyan-400/40 px-1 text-xs font-semibold text-cyan-200"
                onClick={() => startEdit(selected)}
              >
                แก้ไข
              </button>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-center rounded-full border border-rose-400/35 px-1 text-xs font-semibold text-rose-300"
                onClick={() => handleDelete(selected)}
              >
                ลบ
              </button>
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-center rounded-full border border-white/15 bg-white/5 px-1 text-xs font-semibold text-white"
                onClick={() => {
                  setSelectedId(null);
                  setEditing(false);
                }}
              >
                ตกลง
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-label="บันทึกส่งงาน" className="pt-3 pb-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-[#0c1830] text-white"
          aria-label="กลับหน้าโปรไฟล์"
          onClick={onBack}
        >
          <BackIcon />
        </button>
        <h2 className="min-w-0 flex-1 truncate rounded-full border border-white/15 bg-white/5 px-3 py-2 text-center text-sm font-semibold text-white">
          บันทึกส่งงาน
        </h2>
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-cyan-400/50 bg-cyan-400/15 text-xl font-light text-cyan-200"
          aria-label="เพิ่มงานใหม่"
          aria-expanded={formOpen}
          onClick={() => {
            setFormError(null);
            setFormOpen((open) => !open);
          }}
        >
          +
        </button>
      </div>

      {formOpen ? (
        <form
          className="mt-3 flex flex-col gap-3 rounded-3xl border border-white/10 bg-[#0c1830] p-4"
          onSubmit={handleAdd}
        >
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            วิชา
            <select
              value={subjectChoice}
              onChange={(e) => setSubjectChoice(e.target.value)}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
            >
              {HOMEWORK_SUBJECTS.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </label>
          {subjectChoice === OTHER_SUBJECT_OPTION ? (
            <input
              value={customSubject}
              onChange={(e) => setCustomSubject(e.target.value)}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="พิมพ์ชื่อวิชา"
              autoComplete="off"
            />
          ) : null}
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            ชื่องาน
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-11 rounded-2xl border border-white/10 bg-[#07111f] px-3 text-sm font-medium text-white"
              placeholder="ชื่องาน"
              autoComplete="off"
              autoFocus
            />
          </label>
          <div className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            <span>วันที่ส่ง</span>
            <ThaiDatePicker value={dueDate} onChange={setDueDate} />
          </div>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-300">
            รายละเอียดงาน
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={3}
              className="rounded-2xl border border-white/10 bg-[#07111f] px-3 py-2.5 text-sm font-medium text-white"
              placeholder="รายละเอียดงาน"
            />
          </label>
          {formError ? (
            <p role="alert" className="text-xs font-semibold text-warn">
              {formError}
            </p>
          ) : null}
          <button
            type="submit"
            className="min-h-11 rounded-full bg-gradient-to-r from-cyan-500 to-sky-500 text-sm font-semibold text-[#041018]"
          >
            บันทึก
          </button>
        </form>
      ) : null}

      {items.length > 0 ? (
        <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#0c1830]">
          <div className="grid grid-cols-[1fr_auto] items-center border-b border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-slate-400">
            <span>งาน / วิชา</span>
            <span>สถานะ</span>
          </div>
          <ul className="divide-y divide-white/10">
            {items.map((item) => {
              const status = getHomeworkStatus(item.dueDate, item.submitted);
              return (
                <li
                  key={item.id}
                  className="flex items-center gap-2 px-3 py-2 transition-colors hover:bg-white/[0.03]"
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => openDetail(item)}
                  >
                    <p
                      className={`truncate text-sm font-semibold leading-snug ${
                        item.submitted ? "text-slate-400 line-through" : "text-white"
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-xs leading-snug text-slate-300">
                      <span className="text-cyan-200">{item.subject}</span>
                      {" · "}
                      {formatDueDate(item.dueDate)}
                    </p>
                    {item.details ? (
                      <p className="mt-0.5 truncate text-xs leading-snug text-slate-200">
                        {item.details}
                      </p>
                    ) : null}
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-1 text-xs font-semibold leading-none ${TONE_CLASS[status.tone]}`}
                    >
                      {status.label}
                    </span>
                    <button
                      type="button"
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold leading-none transition-colors ${
                        item.submitted
                          ? "border border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                          : "border border-white/15 bg-white/5 text-slate-100 hover:border-emerald-400/40 hover:text-emerald-200"
                      }`}
                      onClick={() => toggleSubmitted(item.id)}
                    >
                      {item.submitted ? "✓" : "ส่งแล้ว"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function BackIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M15 5 8 12l7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
