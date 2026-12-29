import type { PluginAgentSnapshot } from "@getpaseo/plugin";
import type { AgentRef, PluginScreenProps } from "@getpaseo/plugin/client";
import { useAgent, useAgents, usePaseo, useWorkspace } from "@getpaseo/plugin/client";
import { Icon, Modal, ProviderIcon } from "@getpaseo/plugin/client/ui";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useSplitTranslation, type Translate } from "./i18n";
import {
  formatConversationLabels,
  selectAttentionFields,
  selectSlotAgent,
  selectWorkspaceDisplay,
  statusText,
  toneColor,
  toneOf,
  useHostInfo,
} from "./status";
import {
  extractLastAssistantMessage,
  other,
  sameTarget,
  sidePlacement,
  type AgentTarget,
  type Side,
  type SplitOrientation,
} from "./store";
import {
  CONTROL_HIT_SLOP,
  CONTROL_SIZE,
  HINT_ICON,
  LINE_ICON,
  LineIcon,
  pressable,
  RADIUS,
  StatusDot,
  textSize,
  titleSize,
} from "./ui";

type Theme = PluginScreenProps["theme"];
type ProviderSubagent = Awaited<
  ReturnType<ReturnType<ReturnType<typeof usePaseo>["agents"]["ref"]>["providerSubagents"]["list"]>
>["subagents"][number];

const hasModal = typeof Modal === "function";
const hasProviderIcon = typeof ProviderIcon === "function";
const EMPTY_AGENT_QUERY = { where: () => false };

function childPriority(agent: PluginAgentSnapshot): number {
  if (agent.status === "error" || agent.attentionReason === "error") return 0;
  if (
    (agent.pendingPermissions?.length ?? 0) > 0 ||
    (agent.requiresAttention && agent.attentionReason === "permission")
  ) {
    return 1;
  }
  if (agent.requiresAttention) return 2;
  if (agent.status === "running" || agent.status === "initializing") return 3;
  return 4;
}

function providerSubagentPriority(status: ProviderSubagent["status"]): number {
  if (status === "failed") return 0;
  if (status === "running") return 1;
  if (status === "completed") return 2;
  return 3;
}

function compareProviderSubagents(a: ProviderSubagent, b: ProviderSubagent): number {
  const diff = providerSubagentPriority(a.status) - providerSubagentPriority(b.status);
  if (diff !== 0) return diff;
  return b.updatedAt.localeCompare(a.updatedAt);
}

function providerSubagentTone(status: ProviderSubagent["status"]): "running" | "error" | "idle" {
  if (status === "running") return "running";
  if (status === "failed") return "error";
  return "idle";
}

function providerSubagentStatusText(status: ProviderSubagent["status"], t: Translate): string {
  if (status === "running") return t("status.running");
  if (status === "failed") return t("status.error");
  if (status === "canceled") return t("linked.canceled");
  return t("linked.completed");
}

function compareChildren(a: PluginAgentSnapshot, b: PluginAgentSnapshot): number {
  const diff = childPriority(a) - childPriority(b);
  if (diff !== 0) return diff;
  return (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? "");
}

function openOppositeLabel(
  t: Translate,
  side: Side,
  orientation: SplitOrientation,
  replace: boolean,
): string {
  const dest = sidePlacement(other(side), orientation);
  const key = replace
    ? ({
        left: "linked.replaceLeft",
        right: "linked.replaceRight",
        top: "linked.replaceTop",
        bottom: "linked.replaceBottom",
      } as const)
    : ({
        left: "linked.openLeft",
        right: "linked.openRight",
        top: "linked.openTop",
        bottom: "linked.openBottom",
      } as const);
  return t(key[dest]);
}

const LinkedAgentRow = memo(function LinkedAgentRow({
  agentRef,
  isParent,
  alreadyOpposite,
  actionHint,
  theme,
  t,
  onSelect,
}: {
  agentRef: AgentRef;
  isParent?: boolean;
  alreadyOpposite: boolean;
  actionHint: string;
  theme: Theme;
  t: Translate;
  onSelect(target: AgentTarget): void;
}) {
  const agent = useAgent(agentRef, selectSlotAgent);
  const workspace = useWorkspace(agent ? agent.workspace : "", selectWorkspaceDisplay);
  const { labels: hostLabels, multiHost } = useHostInfo();

  const handlePress = useCallback(() => {
    if (!agent) return;
    onSelect({ agentId: agent.id, hostId: agent.hostId });
  }, [agent, onSelect]);

  if (!agent) return null;

  const hostLabel = hostLabels.get(agent.hostId) ?? agent.hostId;
  const labels = formatConversationLabels({
    agent,
    workspace,
    hostLabel,
    multiHost,
    preferAgentTitle: true,
    fallbackTitle: t("common.untitled"),
  });
  const tone = toneOf(agent);
  const status = statusText(agent, t);
  const details = [labels.workspaceTitle ?? labels.project, labels.host, status].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${labels.primary}${status ? `, ${status}` : ""}, ${alreadyOpposite ? t("linked.alreadyShown") : actionHint}`}
      onPress={handlePress}
      style={pressable(theme, {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderRadius: RADIUS.box,
        borderWidth: 1,
        borderColor: alreadyOpposite ? theme.colors.accent : theme.colors.border,
        backgroundColor: theme.colors.surface1,
      }, alreadyOpposite)}
    >
      <StatusDot color={toneColor(theme, tone)} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {hasProviderIcon ? (
            <LineIcon>
              <ProviderIcon
                provider={agent.provider}
                hostId={agent.hostId}
                size={LINE_ICON}
                color={theme.colors.foregroundMuted}
              />
            </LineIcon>
          ) : null}
          <Text
            numberOfLines={1}
            ellipsizeMode="middle"
            style={{
              flexShrink: 1,
              color: theme.colors.foreground,
              fontSize: titleSize(theme),
            }}
          >
            {labels.primary}
          </Text>
          {isParent ? (
            <Text
              style={{
                paddingHorizontal: 6,
                paddingVertical: 1,
                borderRadius: RADIUS.pill,
                backgroundColor: theme.colors.surface2,
                color: theme.colors.foregroundMuted,
                fontSize: textSize(theme),
                overflow: "hidden",
              }}
            >
              {t("linked.parentBadge")}
            </Text>
          ) : null}
        </View>
        {details.length > 0 ? (
          <Text
            numberOfLines={1}
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: textSize(theme),
            }}
          >
            {details.join(" · ")}
          </Text>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={{
          color: alreadyOpposite ? theme.colors.accent : theme.colors.foregroundMuted,
          fontSize: textSize(theme),
          flexShrink: 0,
        }}
      >
        {alreadyOpposite ? t("linked.alreadyShown") : actionHint}
      </Text>
    </Pressable>
  );
});

/** Follows provider-internal subagents (Paseo 0.23+) for one active slot conversation. */
function useProviderSubagents(agentRef: AgentRef): readonly ProviderSubagent[] {
  const paseo = usePaseo();
  const [subagents, setSubagents] = useState<readonly ProviderSubagent[]>([]);

  useEffect(() => {
    let disposed = false;
    setSubagents([]);

    let handle: ReturnType<ReturnType<typeof usePaseo>["agents"]["ref"]>["providerSubagents"] | null =
      null;
    try {
      handle = paseo.agents.ref(agentRef).providerSubagents;
    } catch {
      return;
    }
    if (!handle || typeof handle.list !== "function") return;

    const map = new Map<string, ProviderSubagent>();
    const flush = () => {
      if (disposed) return;
      setSubagents([...map.values()].sort(compareProviderSubagents));
    };

    const reload = async () => {
      try {
        const result = await handle.list();
        if (disposed) return;
        map.clear();
        for (const item of result.subagents) map.set(item.id, item);
        flush();
      } catch {
        // Host does not support provider subagents or agent closed: keep empty cleanly.
      }
    };

    const subscription =
      typeof handle.subscribe === "function"
        ? handle.subscribe((event) => {
            if (disposed) return;
            if (event.type === "upsert") {
              map.set(event.subagent.id, event.subagent);
              flush();
            } else if (event.type === "remove") {
              if (map.delete(event.subagentId)) flush();
            } else if (event.type === "subscription_restored") {
              void reload();
            }
          })
        : null;

    const start = async () => {
      try {
        if (subscription) await subscription.ready;
      } catch {
        return;
      }
      if (!disposed) await reload();
    };
    void start();

    return () => {
      disposed = true;
      try {
        subscription?.release();
      } catch {
        // Best-effort cleanup on unmount or conversation change.
      }
    };
  }, [paseo, agentRef]);

  return subagents;
}

const ProviderSubagentRow = memo(function ProviderSubagentRow({
  agentRef,
  subagent,
  theme,
  t,
}: {
  agentRef: AgentRef;
  subagent: ProviderSubagent;
  theme: Theme;
  t: Translate;
}) {
  const paseo = usePaseo();
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [previewLoaded, setPreviewLoaded] = useState(false);

  const toggle = useCallback(() => {
    setExpanded((prev) => {
      const next = !prev;
      if (next && !previewLoaded && !loading) {
        setLoading(true);
        void paseo.agents
          .ref(agentRef)
          .providerSubagents.timeline(subagent.id, { direction: "tail", limit: 15 })
          .then((page) => {
            setPreview(extractLastAssistantMessage(page.rows));
            setPreviewLoaded(true);
            setLoading(false);
          })
          .catch(() => {
            setPreview(null);
            setPreviewLoaded(true);
            setLoading(false);
          });
      }
      return next;
    });
  }, [paseo, agentRef, subagent.id, previewLoaded, loading]);

  const title = subagent.title?.trim() || subagent.description?.trim() || t("common.subagent");
  const statusLabel = providerSubagentStatusText(subagent.status, t);
  const detail =
    subagent.title?.trim() && subagent.description?.trim()
      ? `${statusLabel} · ${subagent.description.trim()}`
      : statusLabel;

  return (
    <View
      style={{
        borderRadius: RADIUS.box,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
        overflow: "hidden",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${title}, ${statusLabel}`}
        onPress={toggle}
        style={pressable(theme, {
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 10,
          paddingVertical: 9,
        })}
      >
        <StatusDot color={toneColor(theme, providerSubagentTone(subagent.status))} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {hasProviderIcon ? (
              <LineIcon>
                <ProviderIcon
                  provider={subagent.provider}
                  hostId={agentRef.hostId}
                  size={LINE_ICON}
                  color={theme.colors.foregroundMuted}
                />
              </LineIcon>
            ) : null}
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{
                flexShrink: 1,
                color: theme.colors.foreground,
                fontSize: titleSize(theme),
              }}
            >
              {title}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={{
              color: theme.colors.foregroundMuted,
              fontSize: textSize(theme),
            }}
          >
            {detail}
          </Text>
        </View>
        <Icon
          name={expanded ? "ChevronUp" : "ChevronDown"}
          size={HINT_ICON}
          color={theme.colors.foregroundMuted}
        />
      </Pressable>
      {expanded ? (
        <View
          style={{
            paddingHorizontal: 10,
            paddingBottom: 9,
            paddingTop: 4,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
        >
          {loading ? (
            <ActivityIndicator size="small" color={theme.colors.foregroundMuted} />
          ) : (
            <Text
              selectable
              numberOfLines={8}
              style={{
                color: preview ? theme.colors.foreground : theme.colors.foregroundMuted,
                fontSize: textSize(theme),
              }}
            >
              {preview ?? t("linked.noPreview")}
            </Text>
          )}
        </View>
      ) : null}
    </View>
  );
});

/**
 * Compact header micro-badge surfacing live subagents, parent link, and passive background work
 * for the conversation in this slot (hidden completely when count is 0). Tapping opens a lightweight
 * modal to jump any linked conversation straight into the opposite split pane in one tap.
 */
export const LinkedConversationsControl = memo(function LinkedConversationsControl({
  agentRef,
  parentAgentRef,
  backgroundWorkCount,
  side,
  otherTarget,
  orientation,
  fallbackHostId,
  theme,
  onOpenOpposite,
}: {
  agentRef: AgentRef;
  parentAgentRef: AgentRef | null;
  backgroundWorkCount: number;
  side: Side;
  otherTarget?: AgentTarget | null;
  orientation: SplitOrientation;
  fallbackHostId: string;
  theme: Theme;
  onOpenOpposite(side: Side, target: AgentTarget): void;
}) {
  const { t } = useSplitTranslation();
  const [open, setOpen] = useState(false);

  const agentKey = agentRef.key;
  const childrenQuery = useMemo(
    () => ({
      where: (candidate: PluginAgentSnapshot) =>
        !candidate.background && candidate.parentAgent?.key === agentKey,
      orderBy: compareChildren,
    }),
    [agentKey],
  );
  const childRefs = useAgents(childrenQuery);

  // Lightweight live attention / running summary across child subagents.
  const activeChildrenQuery = useMemo(
    () =>
      childRefs.length > 0
        ? {
            where: (candidate: PluginAgentSnapshot) =>
              !candidate.background &&
              candidate.parentAgent?.key === agentKey &&
              (candidate.status === "running" ||
                candidate.status === "initializing" ||
                candidate.status === "error" ||
                candidate.requiresAttention),
          }
        : EMPTY_AGENT_QUERY,
    [childRefs.length, agentKey],
  );
  const activeChildren = useAgents(activeChildrenQuery);

  const attentionChildrenQuery = useMemo(
    () =>
      activeChildren.length > 0
        ? {
            where: (candidate: PluginAgentSnapshot) =>
              !candidate.background &&
              candidate.parentAgent?.key === agentKey &&
              (candidate.status === "error" || candidate.requiresAttention),
            orderBy: compareChildren,
          }
        : EMPTY_AGENT_QUERY,
    [activeChildren.length, agentKey],
  );
  const attentionChildren = useAgents(attentionChildrenQuery);
  const mostUrgentChild = useAgent(attentionChildren[0] ?? "", selectAttentionFields);

  const parentSnapshot = useAgent(parentAgentRef ?? "", selectSlotAgent);
  const providerSubagents = useProviderSubagents(agentRef);
  const hasParent = Boolean(parentAgentRef && parentSnapshot);
  const childCount = childRefs.length;
  const providerSubagentCount = providerSubagents.length;
  const providerSubagentFailed = providerSubagents.some((item) => item.status === "failed");
  const providerSubagentRunning = providerSubagents.some((item) => item.status === "running");
  const hasAnything =
    childCount > 0 || providerSubagentCount > 0 || hasParent || backgroundWorkCount > 0;

  const styles = useMemo(
    () => ({
      pill: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 4,
        height: CONTROL_SIZE,
        paddingHorizontal: 8,
        borderRadius: RADIUS.button,
      },
      count: {
        color: theme.colors.foreground,
        fontSize: textSize(theme),
      },
      section: { marginBottom: 14, gap: 6 },
      sectionTitle: {
        color: theme.colors.foregroundMuted,
        fontSize: textSize(theme),
        marginBottom: 2,
      },
      bgCard: {
        flexDirection: "row" as const,
        alignItems: "center" as const,
        gap: 8,
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderRadius: RADIUS.box,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface1,
      },
      bgText: {
        flex: 1,
        color: theme.colors.foreground,
        fontSize: textSize(theme),
      },
    }),
    [theme],
  );

  const handleSelectLinked = useCallback(
    (target: AgentTarget) => {
      setOpen(false);
      onOpenOpposite(side, target);
    },
    [onOpenOpposite, side],
  );

  if (!hasAnything || !hasModal) return null;

  const dotColor =
    attentionChildren.length > 0
      ? toneColor(theme, toneOf(mostUrgentChild))
      : providerSubagentFailed
        ? theme.colors.statusDanger
        : activeChildren.length > 0 || providerSubagentRunning || backgroundWorkCount > 0
          ? theme.colors.accent
          : null;

  const linkedCount = childCount + providerSubagentCount + (hasParent ? 1 : 0);
  const badgeIcon = linkedCount > 0 ? "GitBranch" : "Activity";
  const badgeNumber = linkedCount > 0 ? linkedCount : backgroundWorkCount;
  const actionHint = openOppositeLabel(t, side, orientation, Boolean(otherTarget));
  const labelParts: string[] = [];
  if (linkedCount > 0) {
    labelParts.push(
      linkedCount === 1 ? t("linked.countOne") : t("linked.countMany", { count: linkedCount }),
    );
  }
  if (attentionChildren.length > 0) {
    labelParts.push(t("linked.attentionCount", { count: attentionChildren.length }));
  } else if (activeChildren.length > 0) {
    labelParts.push(t("linked.activeCount", { count: activeChildren.length }));
  }
  if (backgroundWorkCount > 0) {
    labelParts.push(
      backgroundWorkCount === 1
        ? t("linked.backgroundOne")
        : t("linked.backgroundMany", { count: backgroundWorkCount }),
    );
  }
  const badgeLabel = labelParts.length > 0 ? labelParts.join(", ") : t("linked.buttonLabel");

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={badgeLabel}
        {...({ title: badgeLabel } as object)}
        hitSlop={{ top: CONTROL_HIT_SLOP, bottom: CONTROL_HIT_SLOP }}
        style={pressable(theme, styles.pill, true)}
        onPress={() => setOpen(true)}
      >
        {dotColor ? <StatusDot color={dotColor} /> : null}
        <Icon name={badgeIcon} size={LINE_ICON} color={theme.colors.foregroundMuted} />
        {badgeNumber !== null ? <Text style={styles.count}>{badgeNumber}</Text> : null}
      </Pressable>

      {open ? (
        <Modal
          open
          onOpenChange={setOpen}
          title={t("linked.modalTitle")}
          icon={<Icon name="GitBranch" size={16} color={theme.colors.foreground} />}
        >
          <Modal.Content>
            {hasParent && parentAgentRef ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t("linked.parentSection")}</Text>
                <LinkedAgentRow
                  agentRef={parentAgentRef}
                  isParent
                  alreadyOpposite={sameTarget(
                    otherTarget ?? null,
                    { agentId: parentAgentRef.id, hostId: parentAgentRef.hostId },
                    fallbackHostId,
                  )}
                  actionHint={actionHint}
                  theme={theme}
                  t={t}
                  onSelect={handleSelectLinked}
                />
              </View>
            ) : null}

            {childRefs.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t("linked.subagentsSection")} ({childRefs.length})
                </Text>
                {childRefs.map((ref) => (
                  <LinkedAgentRow
                    key={ref.key}
                    agentRef={ref}
                    alreadyOpposite={sameTarget(
                      otherTarget ?? null,
                      { agentId: ref.id, hostId: ref.hostId },
                      fallbackHostId,
                    )}
                    actionHint={actionHint}
                    theme={theme}
                    t={t}
                    onSelect={handleSelectLinked}
                  />
                ))}
              </View>
            ) : null}

            {providerSubagents.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>
                  {t("linked.providerSubagentsSection")} ({providerSubagents.length})
                </Text>
                {providerSubagents.map((subagent) => (
                  <ProviderSubagentRow
                    key={subagent.id}
                    agentRef={agentRef}
                    subagent={subagent}
                    theme={theme}
                    t={t}
                  />
                ))}
              </View>
            ) : null}

            {backgroundWorkCount > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t("linked.backgroundSection")}</Text>
                <View style={styles.bgCard}>
                  <Icon name="Activity" size={LINE_ICON} color={theme.colors.accent} />
                  <Text style={styles.bgText}>
                    {backgroundWorkCount === 1
                      ? t("linked.backgroundOne")
                      : t("linked.backgroundMany", { count: backgroundWorkCount })}
                  </Text>
                </View>
              </View>
            ) : null}
          </Modal.Content>
        </Modal>
      ) : null}
    </>
  );
});
