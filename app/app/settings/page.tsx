"use client";

import { useState } from "react";
import { Download, Moon, RotateCcw, Sun, Trash2, Upload } from "lucide-react";
import { Button, Card, Chip, Field, SectionHeader, Switch, Tabs } from "@/components/ui";
import { useStore } from "@/lib/store";
import { WORKSPACE_DEFAULTS } from "@/lib/seed";
import type { ReplyControl, WeekStart } from "@/lib/types";

const ZONES = [
  "Asia/Kuala_Lumpur",
  "Asia/Singapore",
  "Asia/Jakarta",
  "Asia/Bangkok",
  "Asia/Manila",
  "Australia/Sydney",
  "Europe/London",
  "America/New_York",
];

/**
 * Fallbacks for a payload written before the profile was persisted: the same
 * handle and bio this form used to hardcode, so an old browser keeps rendering
 * exactly what it rendered before.
 */
const DEFAULT_HANDLE = "@adib.builds";
const DEFAULT_BIO = "Builder. XAUUSD trader. Writing about systems that ship.";

/** Option labels for the workspace reply-control default. */
const REPLY_LABELS: Record<ReplyControl, string> = {
  everyone: "Everyone",
  accounts_you_follow: "Accounts you follow",
  followers_only: "Followers only",
  mentioned_only: "Mentioned only",
};

const WEEK_LABELS: Record<WeekStart, string> = {
  monday: "Monday",
  sunday: "Sunday",
};

export default function SettingsPage() {
  const { user, settings, updateSettings, setTheme, resetDemo, updateUser, toast } = useStore();
  const [tab, setTab] = useState("profile");
  const [profile, setProfile] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    workspace: user?.workspace ?? "",
    handle: user?.handle ?? DEFAULT_HANDLE,
    bio: user?.bio ?? DEFAULT_BIO,
  });
  /**
   * The Delivery card used to hold four uncontrolled defaults and its Save
   * button only raised a toast, so a new alert email, webhook or quiet period
   * was gone on the next reload while the screen said "saved". These mirror
   * the toggles beside them: held here, written to the store on Save, and the
   * quiet window is the same one the Automation screen prints.
   */
  const [delivery, setDelivery] = useState({
    alertEmail: settings.notifications.alertEmail || user?.email || "",
    webhook: settings.notifications.webhook ?? "",
    quietStart: settings.notifications.quietStart ?? "23:00",
    quietEnd: settings.notifications.quietEnd ?? "07:00",
  });
  /**
   * The Workspace tab's three defaults were uncontrolled: "Week starts on"
   * and "Default reply control" held a value only in the browser form and
   * "Default topic tag" was a plain input, so every change was gone on the
   * next reload while the screen still showed the old one, and the calendar
   * opened on Sunday under a label that read Monday. They are stored here
   * now, written to the store by the two save buttons below, and read by the
   * calendar grids and the composer.
   */
  const [defaults, setDefaults] = useState(() => settings.defaults ?? WORKSPACE_DEFAULTS);

  /**
   * Both save buttons below only raised a toast: the form was local state, so
   * the new name, email, handle, bio and workspace name were thrown away and
   * the next reload showed the old ones again while the screen promised that
   * "changes stay in your browser". Saving now writes to the store, which the
   * account menu, the dashboard greeting and every post author read.
   */
  function saveProfile() {
    const name = profile.name.trim();
    const email = profile.email.trim();
    const handle = profile.handle.trim();
    if (!name || !email.includes("@")) {
      toast({
        title: "Name and email required",
        body: "The address is where invite links and failure alerts land.",
        tone: "warn",
      });
      return;
    }
    updateUser({ name, email, handle, bio: profile.bio });
    setProfile({ ...profile, name, email, handle });
    toast({ title: "Profile saved", body: "Used across your posts and invites.", tone: "ok" });
  }

  function saveWorkspace() {
    const workspace = profile.workspace.trim();
    if (!workspace) {
      toast({ title: "Workspace name required", tone: "warn" });
      return;
    }
    updateUser({ workspace });
    updateSettings({
      defaults: { ...(settings.defaults ?? WORKSPACE_DEFAULTS), weekStartsOn: defaults.weekStartsOn },
    });
    setProfile({ ...profile, workspace });
    toast({ title: "Workspace saved", body: workspace, tone: "ok" });
  }

  function saveDefaults() {
    const defaultTag = defaults.defaultTag.trim().replace(/^#/, "");
    if (!defaultTag) {
      toast({
        title: "Default topic tag required",
        body: "A post saved without a tag of its own gets this one.",
        tone: "warn",
      });
      return;
    }
    if (defaultTag.length > 50) {
      toast({
        title: "Tag is too long",
        body: "Topic tags are capped at 50 characters.",
        tone: "warn",
      });
      return;
    }
    updateSettings({
      defaults: {
        ...(settings.defaults ?? WORKSPACE_DEFAULTS),
        replyControl: defaults.replyControl,
        defaultTag,
      },
    });
    setDefaults({ ...defaults, defaultTag });
    toast({
      title: "Publishing defaults saved",
      body: `Who can reply: ${REPLY_LABELS[defaults.replyControl]}. Posts with no tag get #${defaultTag}.`,
      tone: "ok",
    });
  }

  function saveNotifications() {
    const alertEmail = delivery.alertEmail.trim();
    const webhook = delivery.webhook.trim();
    if (!alertEmail.includes("@")) {
      toast({
        title: "Alert email required",
        body: "Retries and failures are reported here.",
        tone: "warn",
      });
      return;
    }
    if (webhook && !/^https:\/\//i.test(webhook)) {
      toast({
        title: "Webhook must be an https URL",
        body: "Slack and Teams both issue https endpoints.",
        tone: "warn",
      });
      return;
    }
    if (!delivery.quietStart || !delivery.quietEnd || delivery.quietStart === delivery.quietEnd) {
      toast({
        title: "Quiet period needs a start and an end",
        body: "Two different times, for example 23:00 and 07:00.",
        tone: "warn",
      });
      return;
    }
    updateSettings({
      notifications: {
        ...settings.notifications,
        alertEmail,
        webhook,
        quietStart: delivery.quietStart,
        quietEnd: delivery.quietEnd,
      },
    });
    setDelivery({ ...delivery, alertEmail, webhook });
    toast({ title: "Notification settings saved", tone: "ok" });
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        level={1}
        title="Settings"
        subtitle="Workspace, notifications and guardrails"
        right={<Chip tone="accent">Demo · changes stay in your browser</Chip>}
      />

      <Tabs
        tabs={[
          { id: "profile", label: "Profile" },
          { id: "workspace", label: "Workspace" },
          { id: "notifications", label: "Notifications" },
          { id: "guardrails", label: "Guardrails" },
          { id: "data", label: "Data & danger" },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "profile" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <SectionHeader title="Your profile" subtitle="Shown to teammates and on reports" />
            <Field label="Full name">
              <input className="input" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            </Field>
            <Field label="Email">
              <input className="input" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
            </Field>
            <Field label="Public handle" hint="The Threads account your queue publishes to.">
              <input className="input" value={profile.handle} onChange={(e) => setProfile({ ...profile, handle: e.target.value })} />
            </Field>
            <Field label="Bio">
              <textarea className="textarea min-h-[80px]" value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
            </Field>
            <Button variant="brand" onClick={saveProfile}>
              Save profile
            </Button>
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionHeader title="Appearance" subtitle="Light by default, dark for late sessions" />
            <div className="grid grid-cols-2 gap-2">
              {(["light", "dark"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTheme(t)}
                  aria-pressed={settings.theme === t}
                  className={
                    "flex min-h-[92px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border text-[13px] font-semibold capitalize transition-colors duration-200 " +
                    (settings.theme === t
                      ? "border-[var(--primary)] bg-[color-mix(in_srgb,var(--primary)_8%,transparent)]"
                      : "border-border hover:border-[var(--secondary)]")
                  }
                >
                  {t === "light" ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
                  {t} mode
                </button>
              ))}
            </div>
            <p className="rounded-xl bg-muted p-3 text-[12px] text-muted-foreground">
              Contrast is checked at 4.5:1 in both themes. Reduced-motion preferences are respected on every
              animation in the app.
            </p>
          </Card>
        </div>
      )}

      {tab === "workspace" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <SectionHeader title="Workspace" />
            <Field label="Workspace name">
              <input className="input" value={profile.workspace} onChange={(e) => setProfile({ ...profile, workspace: e.target.value })} />
            </Field>
            <Field label="Timezone" hint="Every slot and scheduled post is stored in UTC and displayed in this zone.">
              <select
                className="select"
                value={settings.timezone}
                onChange={(e) => {
                  updateSettings({ timezone: e.target.value });
                  toast({ title: "Timezone updated", body: e.target.value, tone: "ok" });
                }}
              >
                {ZONES.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </Field>
            <Field label="Week starts on" hint="The calendar month and week grids open on this day.">
              <select
                className="select"
                value={defaults.weekStartsOn}
                onChange={(e) => setDefaults({ ...defaults, weekStartsOn: e.target.value as WeekStart })}
              >
                {(Object.keys(WEEK_LABELS) as WeekStart[]).map((w) => (
                  <option key={w} value={w}>
                    {WEEK_LABELS[w]}
                  </option>
                ))}
              </select>
            </Field>
            <Button variant="brand" onClick={saveWorkspace}>
              Save workspace
            </Button>
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionHeader title="Publishing defaults" />
            <Field label="Default reply control" hint="Who can reply to posts from this workspace.">
              <select
                className="select"
                value={defaults.replyControl}
                onChange={(e) => setDefaults({ ...defaults, replyControl: e.target.value as ReplyControl })}
              >
                {(Object.keys(REPLY_LABELS) as ReplyControl[]).map((r) => (
                  <option key={r} value={r}>
                    {REPLY_LABELS[r]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Default topic tag" hint="Attached when a post has no tag of its own.">
              <input
                className="input"
                value={defaults.defaultTag}
                onChange={(e) => setDefaults({ ...defaults, defaultTag: e.target.value })}
              />
            </Field>
            <Switch
              checked={settings.guardrails.requireApproval}
              onChange={(v) => updateSettings({ guardrails: { ...settings.guardrails, requireApproval: v } })}
              label="Require approval for new drafts"
              description="Applies to every teammate except owners."
            />
            <Button variant="brand" onClick={saveDefaults}>
              Save defaults
            </Button>
          </Card>
        </div>
      )}

      {tab === "notifications" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <SectionHeader title="In-app and email" />
            <Switch
              checked={settings.notifications.publishFailed}
              onChange={(v) => updateSettings({ notifications: { ...settings.notifications, publishFailed: v } })}
              label="Failed publishes"
              description="Immediate alert with the platform error and a retry button."
            />
            <Switch
              checked={settings.notifications.approvals}
              onChange={(v) => updateSettings({ notifications: { ...settings.notifications, approvals: v } })}
              label="Approval requests"
              description="Pinged when a draft needs your sign off."
            />
            <Switch
              checked={settings.notifications.weeklyDigest}
              onChange={(v) => updateSettings({ notifications: { ...settings.notifications, weeklyDigest: v } })}
              label="Weekly digest"
              description="Monday morning summary: what published, what performed, what is queued."
            />
            <Switch
              checked={settings.notifications.publishSuccess}
              onChange={(v) => updateSettings({ notifications: { ...settings.notifications, publishSuccess: v } })}
              label="Every successful publish"
              description="Off by default. Useful for the first week, noisy after that."
            />
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionHeader title="Delivery" />
            <Field label="Alert email" hint="Where retries and failures are reported.">
              <input
                className="input"
                type="email"
                value={delivery.alertEmail}
                onChange={(e) => setDelivery({ ...delivery, alertEmail: e.target.value })}
              />
            </Field>
            <Field label="Slack or Teams webhook" hint="Optional. Receives the same payloads as the API webhook.">
              <input
                className="input"
                placeholder="https://hooks.slack.com/services/…"
                value={delivery.webhook}
                onChange={(e) => setDelivery({ ...delivery, webhook: e.target.value })}
              />
            </Field>
            <Field label="Quiet period" hint="No alerts fired inside this window unless a publish failed.">
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="input"
                  type="time"
                  aria-label="Quiet period start"
                  value={delivery.quietStart}
                  onChange={(e) => setDelivery({ ...delivery, quietStart: e.target.value })}
                />
                <input
                  className="input"
                  type="time"
                  aria-label="Quiet period end"
                  value={delivery.quietEnd}
                  onChange={(e) => setDelivery({ ...delivery, quietEnd: e.target.value })}
                />
              </div>
            </Field>
            <Button variant="brand" onClick={saveNotifications}>
              Save notifications
            </Button>
          </Card>
        </div>
      )}

      {tab === "guardrails" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <SectionHeader title="Publishing guardrails" subtitle="Hard stops the scheduler cannot override" />
            <Switch
              checked={settings.guardrails.autoPublish}
              onChange={(v) => updateSettings({ guardrails: { ...settings.guardrails, autoPublish: v } })}
              label="Auto-publish"
              description="When off, the queue only prepares posts and waits for you."
            />
            <Field label="Daily post cap" hint="Deliberately below the Threads limit of 250 per 24 hours.">
              <input
                type="number"
                className="input"
                value={settings.guardrails.dailyPostCap}
                onChange={(e) => updateSettings({ guardrails: { ...settings.guardrails, dailyPostCap: Number(e.target.value) } })}
              />
            </Field>
            <Field label="Minimum gap between posts" hint="Minutes. Prevents burst posting if slots overlap.">
              <input
                type="number"
                className="input"
                value={settings.guardrails.minGapMinutes}
                onChange={(e) => updateSettings({ guardrails: { ...settings.guardrails, minGapMinutes: Number(e.target.value) } })}
              />
            </Field>
            <Switch
              checked={settings.guardrails.respectQuietHours}
              onChange={(v) => updateSettings({ guardrails: { ...settings.guardrails, respectQuietHours: v } })}
              label="Quiet hours"
              description="Blocks automated interactions overnight. Scheduled posts still publish."
            />
          </Card>

          <Card className="flex flex-col gap-3">
            <SectionHeader title="What the scheduler refuses to do" />
            <ul className="flex flex-col gap-2 text-[12.5px]">
              {[
                "Publish identical text twice, even across slots",
                "Exceed 250 posts or 1,000 replies per rolling 24 hours",
                "Publish media from a URL that is not publicly reachable",
                "Retry more than three times without escalating to you",
                "Automate engagement on political, religious or rage-bait topics",
              ].map((x) => (
                <li key={x} className="flex items-start gap-2 rounded-xl border border-border p-3">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-[var(--destructive)]" aria-hidden />
                  {x}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === "data" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <SectionHeader title="Your data" subtitle="Export everything, or start clean" />
            <Button
              variant="outline"
              icon={<Download className="size-4" aria-hidden />}
              onClick={() => {
                const blob = new Blob([JSON.stringify(JSON.parse(localStorage.getItem("threadspilot.demo.v1") ?? "{}"), null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "threadspilot-workspace.json";
                a.click();
                URL.revokeObjectURL(url);
                toast({ title: "Workspace exported", body: "JSON file downloaded.", tone: "ok" });
              }}
            >
              Export workspace as JSON
            </Button>
            <Button
              variant="outline"
              icon={<Upload className="size-4" aria-hidden />}
              onClick={() => toast({ title: "Import is disabled in the demo", tone: "info" })}
            >
              Import from another tool
            </Button>
            <Button
              variant="outline"
              icon={<RotateCcw className="size-4" aria-hidden />}
              onClick={resetDemo}
            >
              Reset demo data to defaults
            </Button>
          </Card>

          <Card className="flex flex-col gap-4 border-[color-mix(in_srgb,var(--destructive)_30%,transparent)]">
            <SectionHeader title="Danger zone" subtitle="These actions are real, even in the demo" />
            <div className="rounded-xl border border-border p-3">
              <p className="text-[13px] font-semibold">Disconnect and erase workspace</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Revokes the Threads token, deletes queued posts and clears stored drafts. Cannot be undone.
              </p>
              <Button
                variant="ghost"
                className="mt-3 text-[var(--destructive)]"
                icon={<Trash2 className="size-4" aria-hidden />}
                onClick={() => {
                  resetDemo();
                  toast({
                    title: "Workspace cleared",
                    body: "Sample data restored. A production build would revoke the token too.",
                    tone: "warn",
                  });
                }}
              >
                Erase everything
              </Button>
            </div>
            <p className="text-[11.5px] text-muted-foreground">
              In production every destructive action requires typed confirmation plus a second approver.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
