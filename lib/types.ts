export type PostStatus =
  | "draft"
  | "scheduled"
  | "queued"
  | "publishing"
  | "published"
  | "failed"
  | "needs_approval"
  | "rejected";

export type Post = {
  id: string;
  text: string;
  mediaUrl?: string | null;
  thread: string[];
  scheduledAt: string | null;
  status: PostStatus;
  slotId?: string | null;
  tags: string[];
  linkUrl?: string | null;
  firstComment?: string | null;
  author: string;
  approver?: string | null;
  error?: string | null;
  metrics?: { likes: number; replies: number; reposts: number; views: number };
  createdAt: string;
  publishedAt?: string | null;
};

export type InboxItem = {
  id: string;
  author: string;
  handle: string;
  avatarHue: number;
  text: string;
  receivedAt: string;
  sentiment: "positive" | "neutral" | "question" | "negative";
  unread: boolean;
  replied: boolean;
  aiDraft: string;
  /** The text the user actually sent, so a replied thread can show it. */
  sentReply?: string | null;
  repliedAt?: string | null;
  postRef: string;
};

export type AutomationRule = {
  id: string;
  name: string;
  trigger: "keyword" | "account" | "topic" | "schedule";
  target: string;
  actions: ("like" | "reply" | "quote" | "repost" | "follow")[];
  dailyCap: number;
  usedToday: number;
  enabled: boolean;
  quietHours: string;
};

export type VoiceProfile = {
  name: string;
  archetype: string;
  tones: { label: string; value: number }[];
  emojiUse: number;
  hashtagUse: number;
  languages: string[];
  signature: string;
  bannedWords: string[];
  samples: string[];
};

export type Slot = {
  id: string;
  label: string;
  days: number[];
  time: string;
  category: string;
  enabled: boolean;
  source: "auto" | "manual";
};

export type PoolItem = {
  id: string;
  text: string;
  category: string;
  used: boolean;
};

export type Connection = {
  connected: boolean;
  handle: string;
  displayName: string;
  avatarHue: number;
  followers: number;
  tokenExpiresAt: string;
  scopes: string[];
  postQuotaUsed: number;
  postQuotaTotal: number;
  replyQuotaUsed: number;
  replyQuotaTotal: number;
  /** Endpoint the integration posts published and failed events to. Optional: older payloads predate it. */
  webhookUrl?: string;
  /** Integration key, rotated from the Connections card. Optional for the same reason. */
  apiKey?: string;
  health: "healthy" | "warning" | "error";
};

export type ActivityItem = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  status: "ok" | "warn" | "error";
};

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: "Owner" | "Editor" | "Approver" | "Viewer";
  status: "active" | "invited";
  avatarHue: number;
};

/** Who is allowed to reply to a post published from this workspace. */
export type ReplyControl = "everyone" | "accounts_you_follow" | "followers_only" | "mentioned_only";

/** Day a calendar week opens on. */
export type WeekStart = "monday" | "sunday";

/**
 * The Workspace tab's defaults. Optional: a payload written before the tab
 * saved anything predates the block.
 */
export type WorkspaceDefaults = {
  weekStartsOn: WeekStart;
  replyControl: ReplyControl;
  defaultTag: string;
};

export type Settings = {
  timezone: string;
  theme: "light" | "dark";
  /** Calendar week start, reply control and fallback topic tag from the Workspace tab. */
  defaults?: WorkspaceDefaults;
  notifications: {
    publishSuccess: boolean;
    publishFailed: boolean;
    weeklyDigest: boolean;
    approvals: boolean;
    /** Delivery settings from the Notifications tab. Optional: older payloads predate them. */
    alertEmail?: string;
    webhook?: string;
    quietStart?: string;
    quietEnd?: string;
  };
  guardrails: {
    autoPublish: boolean;
    requireApproval: boolean;
    respectQuietHours: boolean;
    dailyPostCap: number;
    minGapMinutes: number;
  };
};

export type User = {
  name: string;
  email: string;
  workspace: string;
  plan: "Starter" | "Growth" | "Scale";
  avatarHue: number;
  /** Public @handle from the settings profile form. */
  handle?: string;
  /** One-line bio from the settings profile form. Optional: older payloads predate it. */
  bio?: string;
};

export type Analytics = {
  followers: number[];
  engagementRate: number[];
  reach: number[];
  bestHours: { hour: number; score: number }[];
  dayLabels: string[];
};
