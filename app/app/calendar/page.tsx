"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, Trash2 } from "lucide-react";
import { Button, Card, Chip, Field, Modal, SectionHeader, StatusPill, Switch, Tabs } from "@/components/ui";
import { useStore } from "@/lib/store";
import { WORKSPACE_DEFAULTS } from "@/lib/seed";
import {
  cn,
  DAY_LABELS,
  DAY_SHORT,
  dateFromKey,
  dateKey,
  dayKey,
  fmtTime,
  nextDateAtTime,
  parseLocalInput,
  TZ,
  wallTime,
} from "@/lib/utils";
import type { Post, Slot } from "@/lib/types";

const CATEGORIES = ["Build log", "Trading", "Client work", "Opinion", "Lesson", "Announcement"];

/** Below `sm` the whole cell is the tap target, so the day number works too. */
function phoneWidth() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches;
}

/** Same colour language the desktop chips and the Legend already use. */
function statusDotColor(status: Post["status"]) {
  if (status === "published") return "var(--success)";
  if (status === "failed" || status === "rejected") return "var(--destructive)";
  if (status === "needs_approval") return "var(--warn)";
  return "var(--accent)";
}

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
/**
 * First day of the week that holds `d`. `weekStart` is a JS weekday index
 * (0 = Sunday), so the grid can open on a Monday or a Sunday.
 */
function startOfWeek(d: Date, weekStart: number) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() - weekStart + 7) % 7));
  return x;
}

export default function CalendarPage() {
  const { posts, slots, reschedule, toggleSlot, deleteSlot, addSlot, toast, settings } = useStore();
  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(new Date());
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [slotModal, setSlotModal] = useState(false);
  const [reschedulePost, setReschedulePost] = useState<Post | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  // A month cell is about 37px wide on a phone, so the post chip inside it
  // collapsed to a time plus two characters. Phones now show one dot per post
  // and open the whole day in a sheet instead.
  const [dayOpen, setDayOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState({ label: "", time: "18:00", days: [1, 3, 5] as number[], category: CATEGORIES[0] });
  /** The Workspace tab's Timezone: which zone a post's date and time are read in. */
  const tz = settings.timezone || TZ;

  const byDay = useMemo(() => {
    const map = new Map<string, Post[]>();
    posts.forEach((p) => {
      if (!p.scheduledAt) return;
      const k = dayKey(p.scheduledAt, tz);
      map.set(k, [...(map.get(k) ?? []), p]);
    });
    map.forEach((v) => v.sort((a, b) => new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime()));
    return map;
  }, [posts, tz]);

  /**
   * The Workspace tab's "Week starts on" default decides which weekday the
   * month and week grids open on. It used to save nothing, so both grids
   * always opened on Sunday while the form read Monday.
   */
  const weekStart = (settings.defaults ?? WORKSPACE_DEFAULTS).weekStartsOn === "sunday" ? 0 : 1;
  const dayColumns = [...DAY_LABELS.slice(weekStart), ...DAY_LABELS.slice(0, weekStart)];

  const monthDays = useMemo(() => {
    const first = startOfMonth(cursor);
    const gridStart = startOfWeek(first, weekStart);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      return d;
    });
  }, [cursor, weekStart]);

  const weekDays = useMemo(() => {
    const s = startOfWeek(cursor, weekStart);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(s);
      d.setDate(s.getDate() + i);
      return d;
    });
  }, [cursor, weekStart]);

  /**
   * Move a post to another calendar day and keep the time of day the user
   * reads, which is wall-clock time in the workspace zone rather than the
   * browser's.
   */
  function moveTo(day: Date, post: Post) {
    const time = wallTime(post.scheduledAt ?? new Date().toISOString(), tz);
    const next = parseLocalInput(`${dateKey(day)}T${time}`, tz);
    if (next) reschedule(post.id, next.toISOString());
  }

  function onDrop(day: Date) {
    const post = posts.find((p) => p.id === dragId);
    setDragOver(null);
    setDragId(null);
    if (!post) return;
    moveTo(day, post);
  }

  function openReschedule(post: Post) {
    setReschedulePost(post);
    setRescheduleDate(dayKey(post.scheduledAt ?? new Date().toISOString(), tz));
  }

  const monthLabel = cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const todayKey = dayKey(new Date().toISOString(), tz);

  const sheetDay = dayOpen ? dateFromKey(dayOpen) : null;
  const sheetPosts = dayOpen ? byDay.get(dayOpen) ?? [] : [];

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        level={1}
        title="Calendar"
        subtitle="Drag any post to another day to reschedule it"
        right={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" icon={<ChevronLeft className="size-4" aria-hidden />} onClick={() => shift(-1)}>
              <span className="sr-only sm:not-sr-only">Prev</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
              Today
            </Button>
            <Button variant="ghost" size="sm" icon={<ChevronRight className="size-4" aria-hidden />} onClick={() => shift(1)}>
              <span className="sr-only sm:not-sr-only">Next</span>
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: "month", label: "Month" },
            { id: "week", label: "Week" },
            { id: "list", label: "List" },
          ]}
          active={view}
          onChange={setView}
        />
        <div className="flex items-center gap-3">
          <span className="text-[14px] font-bold">{monthLabel}</span>
          <Chip tone="accent">{posts.filter((p) => p.scheduledAt).length} scheduled</Chip>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {view === "month" && (
            <Card className="overflow-hidden p-0">
              <div className="grid grid-cols-7 border-b border-border bg-muted/60">
                {dayColumns.map((d) => (
                  <div key={d} className="px-1.5 py-2 text-center text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    <span className="hidden sm:inline">{d}</span>
                    <span className="sm:hidden">{d.slice(0, 1)}</span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthDays.map((d, i) => {
                  const key = dateKey(d);
                  const items = byDay.get(key) ?? [];
                  const isMonth = d.getMonth() === cursor.getMonth();
                  const isToday = key === todayKey;
                  return (
                    <div
                      key={i}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(key);
                      }}
                      onDragLeave={() => setDragOver((x) => (x === key ? null : x))}
                      onDrop={() => onDrop(d)}
                      onClick={() => {
                        if (items.length > 0 && phoneWidth()) setDayOpen(key);
                      }}
                      className={cn(
                        "min-h-[92px] border-b border-r border-border p-1.5 transition-colors duration-150 sm:min-h-[118px]",
                        !isMonth && "bg-muted/40",
                        dragOver === key && "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]"
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span
                          className={cn(
                            "grid size-6 place-items-center rounded-full text-[11.5px] font-bold",
                            isToday && "bg-[var(--primary)] text-[var(--on-primary)]",
                            !isMonth && "text-muted-foreground"
                          )}
                        >
                          {d.getDate()}
                        </span>
                        {items.length > 2 && (
                          <span className="hidden text-[10px] font-semibold text-muted-foreground sm:inline">
                            +{items.length - 2}
                          </span>
                        )}
                      </div>
                      {items.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setDayOpen(key)}
                          aria-label={`Show ${items.length} scheduled ${
                            items.length === 1 ? "post" : "posts"
                          } on ${d.toLocaleDateString("en-GB", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          })}`}
                          className="-mx-0.5 flex min-h-11 w-full flex-wrap content-start items-center gap-1 rounded-md px-0.5 py-1.5 text-left sm:hidden"
                        >
                          {items.slice(0, 3).map((p) => (
                            <span
                              key={p.id}
                              className="size-1.5 rounded-full"
                              style={{ background: statusDotColor(p.status) }}
                              aria-hidden
                            />
                          ))}
                          {items.length > 3 && (
                            <span className="text-[9.5px] font-semibold leading-none text-muted-foreground">
                              +{items.length - 3}
                            </span>
                          )}
                        </button>
                      )}
                      <ul className="hidden flex-col gap-1 sm:flex">
                        {items.slice(0, 2).map((p) => (
                          <li key={p.id}>
                            <button
                              draggable
                              onDragStart={() => setDragId(p.id)}
                              onDragEnd={() => setDragId(null)}
                              onClick={() => openReschedule(p)}
                              aria-label={`Reschedule ${fmtTime(p.scheduledAt!, tz)} post: ${p.text.slice(0, 60)}`}
                              className={cn(
                                "w-full cursor-grab rounded-md border-l-[3px] px-1.5 py-1 text-left text-[10.5px] leading-tight transition-opacity duration-150 active:cursor-grabbing",
                                dragId === p.id && "opacity-50",
                                p.status === "published"
                                  ? "border-l-[var(--success)] bg-[color-mix(in_srgb,var(--success)_10%,transparent)]"
                                  : p.status === "failed"
                                    ? "border-l-[var(--destructive)] bg-[color-mix(in_srgb,var(--destructive)_10%,transparent)]"
                                    : p.status === "needs_approval"
                                      ? "border-l-[var(--warn)] bg-[color-mix(in_srgb,var(--warn)_12%,transparent)]"
                                      : "border-l-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]"
                              )}
                              title={`${fmtTime(p.scheduledAt!, tz)} · ${p.text.slice(0, 60)}`}
                            >
                              <span className="font-mono font-bold">{fmtTime(p.scheduledAt!, tz)}</span>{" "}
                              <span className="line-clamp-2">{p.text.slice(0, 46)}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {view === "week" && (
            <Card className="p-0">
              <div className="grid grid-cols-7 border-b border-border bg-muted/60">
                {weekDays.map((d) => (
                  <div key={d.toISOString()} className="px-1.5 py-2 text-center">
                    <p className="text-[10.5px] font-bold uppercase text-muted-foreground">
                      {DAY_LABELS[d.getDay()]}
                    </p>
                    <p className="text-[13px] font-bold">{d.getDate()}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {weekDays.map((d) => {
                  const key = dateKey(d);
                  const items = byDay.get(key) ?? [];
                  return (
                    <div
                      key={key}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(key);
                      }}
                      onDrop={() => onDrop(d)}
                      className={cn(
                        "min-h-[240px] border-r border-border p-1.5 last:border-r-0",
                        dragOver === key && "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]"
                      )}
                    >
                      <ul className="flex flex-col gap-1.5">
                        {items.map((p) => (
                          <li key={p.id}>
                            <button
                              draggable
                              onDragStart={() => setDragId(p.id)}
                              onDragEnd={() => setDragId(null)}
                              onClick={() => openReschedule(p)}
                              aria-label={`Reschedule ${fmtTime(p.scheduledAt!, tz)} post: ${p.text.slice(0, 60)}`}
                              className="w-full cursor-grab rounded-lg border border-border bg-background p-1.5 text-left text-[11px] leading-tight active:cursor-grabbing"
                            >
                              <span className="font-mono font-bold text-[var(--accent)]">
                                {fmtTime(p.scheduledAt!, tz)}
                              </span>
                              <p className="mt-0.5 line-clamp-3">{p.text.slice(0, 70)}</p>
                            </button>
                          </li>
                        ))}
                        {items.length === 0 && (
                          <li className="rounded-lg border border-dashed border-border p-3 text-center text-[10.5px] text-muted-foreground">
                            Drop a post here
                          </li>
                        )}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {view === "list" && (
            <Card className="flex flex-col gap-2">
              {[...posts]
                .filter((p) => p.scheduledAt)
                .sort((a, b) => new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime())
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => openReschedule(p)}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:bg-muted/50"
                  >
                    <span className="w-16 shrink-0 font-mono text-[12px] font-bold text-[var(--accent)]">
                      {new Date(p.scheduledAt!).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        timeZone: tz,
                      })}
                    </span>
                    <span className="hidden w-12 shrink-0 font-mono text-[12px] sm:block">
                      {fmtTime(p.scheduledAt!, tz)}
                    </span>
                    <p className="min-w-0 flex-1 line-clamp-1 text-[13px]">{p.text}</p>
                    <StatusPill status={p.status} />
                  </button>
                ))}
            </Card>
          )}
        </div>

        {/* slots rail */}
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <SectionHeader
              title="Posting slots"
              subtitle="Recurring windows, weekly"
              right={
                <Button size="sm" variant="outline" icon={<Plus className="size-3.5" aria-hidden />} onClick={() => setSlotModal(true)}>
                  Add
                </Button>
              }
            />
            <ul className="flex flex-col gap-3">
              {slots.map((s) => (
                <li key={s.id} className="rounded-xl border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold">{s.label}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11.5px] text-muted-foreground">
                        <Clock className="size-3" aria-hidden />
                        {s.time} · {s.category}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteSlot(s.id)}
                      className="btn btn-ghost btn-icon text-[var(--destructive)]"
                      aria-label={`Delete slot ${s.label}`}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                  <div className="mt-2 flex gap-1">
                    {DAY_SHORT.map((d, i) => (
                      <span
                        key={i}
                        className={cn(
                          "grid size-5 place-items-center rounded text-[10px] font-bold",
                          s.days.includes(i) ? "bg-[var(--primary)] text-[var(--on-primary)]" : "bg-muted text-muted-foreground"
                        )}
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <Chip tone={s.source === "auto" ? "accent" : "muted"}>
                      {s.source === "auto" ? "auto-filled" : "manual"}
                    </Chip>
                    <Switch checked={s.enabled} onChange={() => toggleSlot(s.id)} label="Active" />
                  </div>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Next run {nextDateAtTime(s.time, s.days, tz).toLocaleString("en-GB", {
                      weekday: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: tz,
                    })}
                  </p>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="flex flex-col gap-3">
            <SectionHeader title="Legend" />
            <ul className="flex flex-col gap-2 text-[12.5px]">
              {[
                { c: "var(--success)", l: "Published" },
                { c: "var(--accent)", l: "Scheduled / queued" },
                { c: "var(--warn)", l: "Awaiting approval" },
                { c: "var(--destructive)", l: "Failed, needs retry" },
              ].map((x) => (
                <li key={x.l} className="flex items-center gap-2">
                  <span className="size-3 rounded" style={{ background: x.c }} aria-hidden />
                  {x.l}
                </li>
              ))}
            </ul>
            <p className="flex items-start gap-2 rounded-xl bg-muted p-3 text-[11.5px] text-muted-foreground">
              <CalendarDays className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Dragging keeps the original time of day and only changes the date.
            </p>
          </Card>
        </div>
      </div>

      <Modal
        open={Boolean(sheetDay)}
        onClose={() => setDayOpen(null)}
        title={
          sheetDay
            ? sheetDay.toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })
            : "Day"
        }
        description={`${sheetPosts.length} post${sheetPosts.length === 1 ? "" : "s"} scheduled`}
      >
        <ul className="flex flex-col gap-2">
          {sheetPosts.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setDayOpen(null);
                  openReschedule(p);
                }}
                className="flex min-h-11 w-full flex-col gap-1.5 rounded-xl border border-border p-3 text-left transition-colors duration-150 hover:bg-muted/50"
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-bold text-[var(--accent)]">
                    {fmtTime(p.scheduledAt!, tz)}
                  </span>
                  <StatusPill status={p.status} />
                </span>
                <span className="line-clamp-2 text-[13px] leading-relaxed">{p.text}</span>
                <span className="text-[11.5px] text-muted-foreground">Tap to reschedule</span>
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal
        open={Boolean(reschedulePost)}
        onClose={() => setReschedulePost(null)}
        title="Reschedule post"
        description="Choose a new date. The original posting time stays the same."
        footer={
          <>
            <Button variant="ghost" onClick={() => setReschedulePost(null)}>
              Cancel
            </Button>
            <Button
              variant="brand"
              disabled={!rescheduleDate}
              onClick={() => {
                if (!reschedulePost || !rescheduleDate) return;
                const nextDate = new Date(`${rescheduleDate}T00:00:00`);
                moveTo(nextDate, reschedulePost);
                toast({
                  title: "Post rescheduled",
                  body: `Moved to ${nextDate.toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}`,
                  tone: "ok",
                });
                setReschedulePost(null);
              }}
            >
              Save date
            </Button>
          </>
        }
      >
        <Field
          label="New date"
          hint={reschedulePost ? `Posting time stays ${fmtTime(reschedulePost.scheduledAt!, tz)}` : undefined}
        >
          <input
            type="date"
            className="input"
            value={rescheduleDate}
            onChange={(event) => setRescheduleDate(event.target.value)}
          />
        </Field>
      </Modal>

      <Modal
        open={slotModal}
        onClose={() => setSlotModal(false)}
        title="New posting slot"
        description="Slots repeat weekly. The scheduler fills them from your content pool."
        footer={
          <>
            <Button variant="ghost" onClick={() => setSlotModal(false)}>
              Cancel
            </Button>
            <Button
              variant="brand"
              onClick={() => {
                if (!draft.label.trim()) {
                  toast({ title: "Name the slot", tone: "warn" });
                  return;
                }
                const slot: Omit<Slot, "id"> = {
                  label: draft.label,
                  time: draft.time,
                  days: draft.days.length ? draft.days : [1],
                  category: draft.category,
                  enabled: true,
                  source: "manual",
                };
                addSlot(slot);
                toast({ title: "Slot created", body: `${draft.label} at ${draft.time}`, tone: "ok" });
                setSlotModal(false);
                setDraft({ label: "", time: "18:00", days: [1, 3, 5], category: CATEGORIES[0] });
              }}
            >
              Create slot
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Slot name">
            <input
              className="input"
              value={draft.label}
              onChange={(e) => setDraft({ ...draft, label: e.target.value })}
              placeholder="Evening opinion"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Time">
              <input type="time" className="input" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
            </Field>
            <Field label="Category">
              <select className="select" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Repeat on" hint="Pick at least one day.">
            <div className="flex gap-1.5">
              {DAY_LABELS.map((d, i) => (
                <button
                  key={d}
                  onClick={() =>
                    setDraft((s) => ({
                      ...s,
                      days: s.days.includes(i) ? s.days.filter((x) => x !== i) : [...s.days, i].sort(),
                    }))
                  }
                  aria-pressed={draft.days.includes(i)}
                  className={cn(
                    "h-11 flex-1 cursor-pointer rounded-lg border text-[12px] font-bold transition-colors duration-200",
                    draft.days.includes(i)
                      ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                      : "border-border hover:border-[var(--secondary)]"
                  )}
                >
                  {d[0]}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Modal>
    </div>
  );

  function shift(dir: number) {
    const d = new Date(cursor);
    if (view === "week") d.setDate(d.getDate() + dir * 7);
    else d.setMonth(d.getMonth() + dir);
    setCursor(d);
  }
}
