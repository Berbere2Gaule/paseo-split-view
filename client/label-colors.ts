import { getPaseoClient, usePaseo, type PluginHostSummary } from "@getpaseo/plugin/client";
import { useEffect, useMemo, useState } from "react";
import { isWorkspaceLabelColor, type WorkspaceLabelColorName } from "../shared/label-colors";

const EMPTY_LABEL_COLORS: ReadonlyMap<string, WorkspaceLabelColorName> = new Map();

/**
 * Loads and follows Paseo 0.23.0 workspace label colors across online hosts.
 * Lazy: stays idle until `enabled` is true (e.g. Filters modal open or a label filter active).
 */
export function useWorkspaceLabelColors(
  hosts: readonly PluginHostSummary[],
  currentHostId: string | undefined,
  enabled: boolean,
): ReadonlyMap<string, WorkspaceLabelColorName> {
  const paseo = usePaseo();
  const [byHost, setByHost] = useState<ReadonlyMap<string, ReadonlyMap<string, WorkspaceLabelColorName>>>(
    () => new Map(),
  );

  const onlineHostIds = useMemo(() => {
    if (!enabled) return [] as string[];
    const ids: string[] = [];
    for (const host of hosts) {
      if (host.status === "online") ids.push(host.serverId);
    }
    if (ids.length === 0 && currentHostId) ids.push(currentHostId);
    return ids;
  }, [enabled, hosts, currentHostId]);

  const onlineKey = onlineHostIds.join("\0");

  useEffect(() => {
    if (!enabled || !onlineKey) return;
    let disposed = false;
    const hostIds = onlineKey.split("\0");
    const cleanups: Array<() => void> = [];

    const setHostMap = (hostId: string, entries: ReadonlyMap<string, WorkspaceLabelColorName>) => {
      if (disposed) return;
      setByHost((prev) => {
        const next = new Map(prev);
        next.set(hostId, entries);
        return next;
      });
    };

    const updateHostMap = (
      hostId: string,
      mutate: (next: Map<string, WorkspaceLabelColorName>) => void,
    ) => {
      if (disposed) return;
      setByHost((prev) => {
        const next = new Map(prev);
        const current = new Map(prev.get(hostId) ?? []);
        mutate(current);
        next.set(hostId, current);
        return next;
      });
    };

    for (const hostId of hostIds) {
      let api: Pick<ReturnType<typeof getPaseoClient>, "workspaces"> | null = null;
      try {
        api = hostId === currentHostId ? paseo : getPaseoClient(hostId);
      } catch {
        continue;
      }
      const labelsApi = api?.workspaces?.labels;
      if (!labelsApi || typeof labelsApi.list !== "function") continue;

      const subscription =
        typeof labelsApi.subscribe === "function"
          ? labelsApi.subscribe((event) => {
              if (disposed) return;
              if (event.type === "subscription_restored") {
                const map = new Map<string, WorkspaceLabelColorName>();
                for (const item of event.labels) {
                  if (isWorkspaceLabelColor(item.color)) map.set(item.name, item.color);
                }
                setHostMap(hostId, map);
              } else if (event.type === "upsert") {
                updateHostMap(hostId, (map) => {
                  if (event.previousName && event.previousName !== event.label.name) {
                    map.delete(event.previousName);
                  }
                  if (isWorkspaceLabelColor(event.label.color)) {
                    map.set(event.label.name, event.label.color);
                  }
                });
              } else if (event.type === "remove") {
                updateHostMap(hostId, (map) => {
                  map.delete(event.name);
                });
              }
            })
          : null;

      if (subscription) {
        cleanups.push(() => {
          try {
            subscription.release();
          } catch {
            // Best-effort cleanup on unmount or host change.
          }
        });
      }

      const load = async () => {
        try {
          if (subscription) await subscription.ready;
          if (disposed) return;
          const result = await labelsApi.list();
          if (disposed) return;
          const map = new Map<string, WorkspaceLabelColorName>();
          for (const item of result.labels) {
            if (isWorkspaceLabelColor(item.color)) map.set(item.name, item.color);
          }
          setHostMap(hostId, map);
        } catch {
          // Older remote host without workspace labels catalog: fall back to neutral pills.
        }
      };
      void load();
    }

    return () => {
      disposed = true;
      for (const cleanup of cleanups) cleanup();
    };
  }, [enabled, onlineKey, currentHostId, paseo]);

  return useMemo(() => {
    if (!enabled || byHost.size === 0) return EMPTY_LABEL_COLORS;
    const merged = new Map<string, WorkspaceLabelColorName>();
    // Prefer the selected host's color when two hosts share a label name.
    const orderedIds = currentHostId
      ? [currentHostId, ...onlineHostIds.filter((id) => id !== currentHostId)]
      : onlineHostIds;
    for (const hostId of orderedIds) {
      const entries = byHost.get(hostId);
      if (!entries) continue;
      for (const [name, color] of entries) {
        if (!merged.has(name)) merged.set(name, color);
      }
    }
    return merged.size > 0 ? merged : EMPTY_LABEL_COLORS;
  }, [enabled, byHost, currentHostId, onlineHostIds]);
}
