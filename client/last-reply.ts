import type { AgentRef } from "@getpaseo/plugin/client";
import { usePaseo } from "@getpaseo/plugin/client";
import { extractLastAssistantMessage } from "./store";

/** Reads the latest assistant reply of a conversation, or null when it has none yet. */
export async function fetchLastReply(
  paseo: ReturnType<typeof usePaseo>,
  agentRef: AgentRef,
): Promise<string | null> {
  const page = await paseo.agents.ref(agentRef).timeline.refetch({
    direction: "tail",
    limit: 30,
    projection: "projected",
    wholeTurns: true,
  });
  return extractLastAssistantMessage(page.entries);
}
