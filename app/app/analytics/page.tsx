"use client";

import { useMemo, useState } from "react";
import { Download, Eye, Heart, MessageCircle, Repeat2, TrendingUp, Users } from "lucide-react";
import { Button, Card, Chip, Kpi, SectionHeader, StatusPill, Tabs } from "@/components/ui";
import { BarTrend, Donut, HBar, Heatmap, Sparkline } from "@/components/charts";
import { useStore } from "@/lib/store";
import { fmtDate, pctDelta, TZ } from "@/lib/utils";

const RANGES = [
  { id: "4", label: "4 weeks" },
  { id: "8", label: "8 weeks" },
  { id: "14", label: "14 weeks" },
];

export default function AnalyticsPage() {
  const { analytics, posts, connection, toast, settings } = useStore();
  /** The Workspace tab's Timezone, which the Top posts date column is read in. */
  const tz = settings.timezone || TZ;
  const [range, setRange] = useState("14");

  // The weekly series is the only history this demo has, so the range control
  // windows it in weeks. Everything below reads from that window instead of the
  // full series, which is what makes the tabs actually change the page.
  const totalWeeks = analytics.dayLabels.length;
  const weeks = Math.min(Math.max(Number(range) || totalWeeks, 2), totalWeeks);
  const windowStart = totalWeeks - weeks;

  const published = useMemo(() => {
    const since = Date.now() - weeks * 7 * 86400000;
    return posts
      .filter((p) => p.status === "published" && p.metrics)
      .filter((p) => !p.publishedAt || new Date(p.publishedAt).getTime() >= since)
      .sort((a, b) => (b.metrics?.views ?? 0) - (a.metrics?.views ?? 0));
  }, [posts, weeks]);

  // The window of the same length just before this one, so the headline chips
  // can measure a move against real history. A post has to carry a publish
  // date inside that window to count; one the data never timed cannot be
  // compared against itself.
  const previousPublished = useMemo(() => {
    const until = Date.now() - weeks * 7 * 86400000;
    const since = until - weeks * 7 * 86400000;
    return posts.filter((p) => {
      if (p.status !== "published" || !p.metrics || !p.publishedAt) return false;
      const at = new Date(p.publishedAt).getTime();
      return at >= since && at < until;
    });
  }, [posts, weeks]);

  const windowMetrics = useMemo(() => {
    const followers = analytics.followers.slice(windowStart);
    const labels = analytics.dayLabels.slice(windowStart);
    const reach = analytics.reach.slice(windowStart);
    const base = analytics.followers[windowStart - 1] ?? followers[0] ?? 0;
    const deltas = followers.map((value, i) => ({
      label: labels[i],
      delta: value - (i === 0 ? base : followers[i - 1]),
    }));
    const best = deltas.reduce((a, b) => (b.delta > a.delta ? b : a), { label: labels[0] ?? "", delta: 0 });
    // The reach series is the account's weekly impressions - the same numbers
    // the dashboard prints as "impressions this week" - so the Impressions tile
    // sums this window of it and reads the same bars the chart below draws.
    // A prior window is only a fair comparison when the series holds a full
    // window of the same length before this one.
    const reachTotal = reach.reduce((a, v) => a + v, 0);
    const priorReach = windowStart >= weeks ? analytics.reach.slice(windowStart - weeks, windowStart) : [];
    return {
      followers,
      labels,
      reach,
      netNew: (followers[followers.length - 1] ?? 0) - base,
      startingFollowers: base,
      best,
      peakReach: Math.max(...reach),
      reachTotal,
      priorReachWeeks: priorReach.length,
      priorReachTotal: priorReach.reduce((a, v) => a + v, 0),
    };
  }, [analytics.followers, analytics.dayLabels, analytics.reach, windowStart, weeks]);

  // Likes, replies and reposts are summed from the posts published inside the
  // window; impressions are not, because a post's views accumulate forever and
  // would contradict the weekly reach series drawn under the tiles.
  const totals = useMemo(() => {
    const likes = published.reduce((a, p) => a + (p.metrics?.likes ?? 0), 0);
    const replies = published.reduce((a, p) => a + (p.metrics?.replies ?? 0), 0);
    const reposts = published.reduce((a, p) => a + (p.metrics?.reposts ?? 0), 0);
    return { likes, replies, reposts };
  }, [published]);

  const previousTotals = useMemo(() => {
    return previousPublished.reduce(
      (acc, p) => ({
        likes: acc.likes + (p.metrics?.likes ?? 0),
        replies: acc.replies + (p.metrics?.replies ?? 0),
        reposts: acc.reposts + (p.metrics?.reposts ?? 0),
      }),
      { likes: 0, replies: 0, reposts: 0 }
    );
  }, [previousPublished]);

  // What the note under the interaction bars says. It used to be fixed copy
  // claiming reply-heavy posts reach 3.2x further, which no post measured and
  // this account's own numbers contradict (its lower reply-rate half averages
  // 0.42x the reach of the higher half). The note now states the share the
  // largest bar accounts for, read off the same totals the bars draw.
  const interactionsNote = useMemo(() => {
    const total = totals.likes + totals.replies + totals.reposts;
    if (total === 0) return "No interactions recorded in this window yet.";
    const parts = [
      { label: "Likes", value: totals.likes },
      { label: "Replies", value: totals.replies },
      { label: "Reposts", value: totals.reposts },
    ];
    const top = [...parts].sort((a, b) => b.value - a.value)[0];
    const share = Math.round((top.value / total) * 100);
    return `${top.label} make up ${share}% of the ${total.toLocaleString()} interactions across ${published.length} published post${
      published.length === 1 ? "" : "s"
    }.`;
  }, [totals, published.length]);

  // Each published post lands in one bucket, read from its own mediaUrl and
  // thread fields. A post that is both a thread and carries media counts once,
  // as a thread, so the three numbers always add up to the post count in the
  // middle of the ring.
  const formatMix = useMemo(() => {
    const threads = published.filter((p) => (p.thread?.length ?? 0) > 0).length;
    const media = published.filter((p) => (p.thread?.length ?? 0) === 0 && Boolean(p.mediaUrl)).length;
    return { text: published.length - threads - media, media, threads };
  }, [published]);

  function exportCsv() {
    const header = "date,status,text,likes,replies,reposts,views\n";
    const body = posts
      .map((p) =>
        [
          p.scheduledAt ? new Date(p.scheduledAt).toISOString().slice(0, 10) : "",
          p.status,
          `"${p.text.replace(/"/g, "'").replace(/\n/g, " ")}"`,
          p.metrics?.likes ?? "",
          p.metrics?.replies ?? "",
          p.metrics?.reposts ?? "",
          p.metrics?.views ?? "",
        ].join(",")
      )
      .join("\n");
    const url = URL.createObjectURL(new Blob([header + body], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "threadspilot-report.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Report exported", body: "threadspilot-report.csv downloaded.", tone: "ok" });
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        level={1}
        className="[&>div:last-child]:w-full sm:[&>div:last-child]:w-auto"
        title="Analytics"
        subtitle={`Threads account ${connection.handle} · last ${weeks} weeks`}
        right={
          <>
            <Tabs tabs={RANGES} active={range} onChange={setRange} />
            <Button variant="outline" size="sm" icon={<Download className="size-3.5" aria-hidden />} onClick={exportCsv}>
              Export CSV
            </Button>
          </>
        }
      />

      <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Followers"
          value={connection.followers.toLocaleString()}
          delta={pctDelta(connection.followers, windowMetrics.startingFollowers)}
          hint={`${windowMetrics.netNew > 0 ? "+" : ""}${windowMetrics.netNew.toLocaleString()} in ${weeks} weeks`}
          icon={<Users className="size-4" aria-hidden />}
        />
        <Kpi
          label="Impressions"
          value={`${(windowMetrics.reachTotal / 1000).toFixed(1)}k`}
          delta={
            windowMetrics.priorReachWeeks === weeks
              ? pctDelta(windowMetrics.reachTotal, windowMetrics.priorReachTotal)
              : undefined
          }
          hint={
            windowMetrics.priorReachWeeks === weeks
              ? `vs ${windowMetrics.priorReachTotal.toLocaleString()} in the prior ${weeks} weeks`
              : `Rolling ${weeks} weeks`
          }
          icon={<Eye className="size-4" aria-hidden />}
        />
        <Kpi
          label="Likes"
          value={totals.likes.toLocaleString()}
          delta={pctDelta(totals.likes, previousTotals.likes)}
          hint={
            previousPublished.length === 0
              ? `${(totals.likes / Math.max(1, published.length)).toFixed(0)} per post`
              : `vs ${previousTotals.likes.toLocaleString()} in the prior ${weeks} weeks`
          }
          icon={<Heart className="size-4" aria-hidden />}
        />
        <Kpi
          label="Replies"
          value={totals.replies.toLocaleString()}
          delta={pctDelta(totals.replies, previousTotals.replies)}
          hint={
            previousPublished.length === 0
              ? `${(totals.replies / Math.max(1, published.length)).toFixed(0)} per post`
              : `vs ${previousTotals.replies.toLocaleString()} in the prior ${weeks} weeks`
          }
          icon={<MessageCircle className="size-4" aria-hidden />}
        />
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card className="min-w-0 flex flex-col gap-3">
          <SectionHeader title="Follower growth" subtitle="Net new per week" />
          <Sparkline values={windowMetrics.followers} label="Followers" tone="var(--primary)" />
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <Chip tone="success">
              <TrendingUp className="size-3" aria-hidden />
              {windowMetrics.netNew >= 0 ? "+" : ""}
              {windowMetrics.netNew.toLocaleString()} in {weeks} weeks
            </Chip>
            <span className="text-muted-foreground">
              {`Best week: ${windowMetrics.best.label} (${windowMetrics.best.delta >= 0 ? "+" : ""}${windowMetrics.best.delta.toLocaleString()})`}
            </span>
          </div>
        </Card>

        <Card className="min-w-0 flex flex-col gap-3">
          <SectionHeader title="Reach by week" subtitle="Impressions per week, all posts" />
          <BarTrend
            values={windowMetrics.reach}
            labels={windowMetrics.labels}
            ariaLabel={`Weekly impressions over ${weeks} weeks`}
          />
          <p className="text-[12.5px] text-muted-foreground">
            Peak {windowMetrics.peakReach.toLocaleString()} impressions in a single week
          </p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col gap-3">
          <SectionHeader title="Format mix" subtitle="Share of published posts" />
          <Donut
            total={Math.max(1, published.length)}
            centerValue={String(published.length)}
            centerLabel="posts"
            segments={[
              { label: "Text", value: formatMix.text, color: "var(--primary)" },
              { label: "With media", value: formatMix.media, color: "var(--accent)" },
              { label: "Threads", value: formatMix.threads, color: "var(--success)" },
            ]}
          />
        </Card>

        <Card className="flex flex-col gap-3">
          <SectionHeader title="Best hours" subtitle="Engagement score by hour, last 90 days" />
          <Heatmap data={analytics.bestHours} />
        </Card>

        <Card className="flex flex-col gap-3">
          <SectionHeader title="Interactions by type" />
          <HBar
            ariaLabel="Interactions by type"
            rows={[
              { label: "Likes", value: totals.likes },
              { label: "Replies", value: totals.replies, tone: "var(--accent)" },
              { label: "Reposts", value: totals.reposts, tone: "var(--success)" },
            ]}
          />
          <p className="mt-1 rounded-xl bg-muted p-3 text-[11.5px] text-muted-foreground">
            {interactionsNote}
          </p>
        </Card>
      </div>

      <Card className="flex flex-col gap-3">
        <SectionHeader
          title="Top posts"
          subtitle="Sorted by views"
          right={<Chip tone="accent">{published.length} published</Chip>}
        />
        <div className="overflow-x-auto scroll-thin">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-border text-[11.5px] uppercase tracking-wide text-muted-foreground">
                <th className="py-2.5 pr-3 font-bold">Post</th>
                <th className="w-28 py-2.5 pr-3 font-bold">Date</th>
                <th className="w-20 py-2.5 pr-3 font-bold text-right">Views</th>
                <th className="w-20 py-2.5 pr-3 font-bold text-right">Likes</th>
                <th className="w-20 py-2.5 pr-3 font-bold text-right">Replies</th>
                <th className="w-24 py-2.5 font-bold">Status</th>
              </tr>
            </thead>
            <tbody>
              {published.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[13px] text-muted-foreground">
                    No posts published in this window.
                  </td>
                </tr>
              )}
              {published.slice(0, 8).map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0">
                  <td className="max-w-0 py-3 pr-3">
                    <p className="line-clamp-1 font-medium">{p.text}</p>
                  </td>
                  <td className="py-3 pr-3 text-[12px] text-muted-foreground">
                    {p.publishedAt ? fmtDate(p.publishedAt, tz) : "—"}
                  </td>
                  <td className="py-3 pr-3 text-right font-semibold tabular-nums">
                    {p.metrics?.views.toLocaleString()}
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums">{p.metrics?.likes.toLocaleString()}</td>
                  <td className="py-3 pr-3 text-right tabular-nums">{p.metrics?.replies.toLocaleString()}</td>
                  <td className="py-3">
                    <StatusPill status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-3 text-[12px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Repeat2 className="size-3.5" aria-hidden />
            {totals.reposts.toLocaleString()} reposts on posts published in the last {weeks} weeks
          </span>
          <span>·</span>
          <span>Sample data, not live Threads insights</span>
          <span>·</span>
          <span>Revenue and ad spend are not tracked in this demo</span>
        </div>
      </Card>
    </div>
  );
}
