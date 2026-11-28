/** Plain-language labels for things the backend records with internal names. */

const ACTIONS: Record<string, string> = {
  seed_company: "Set up the company",
  start_onboarding: "Started onboarding",
  map_source: "Read and mapped a data source",
  sync_feed: "Pulled in new records",
  open_case: "Opened a case",
  close_clean: "Closed it: every source agrees",
  accept_variance: "Accepted a small difference under a rule",
  request_approval: "Asked you to decide",
  approve: "Approved",
  correction: "Learned from your note",
  propose_policy: "Suggested a new rule",
  post_ledger: "Booked the entry in the ledger",
  send_message: "Sent the letter",
  hold_payment: "Held a payment",
  propose_action: "Proposed an action",
};

export function actionWords(action: string, allowed = true) {
  const base = ACTIONS[action] ?? action.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  return allowed ? base : `Blocked: ${base.toLowerCase()}`;
}

/** "sarvam:controls_lead" → that agent's name; humans and the system get friendly names. */
export function actorWords(actor: string, agents: { id: string; name: string }[], controller = "You") {
  if (actor.startsWith("human")) return controller;
  if (actor === "system") return "boa";
  return agents.find((a) => a.id === actor)?.name ?? actor.split(":").pop()!.replace(/_/g, " ");
}

/** A rule's settings in one sentence instead of JSON. */
export function ruleWords(params: { mode?: string; value?: number; auto_limit?: number }, inr: (n: number) => string) {
  switch (params.mode) {
    case "accept_below":
      return `Differences under ${inr(params.value ?? 0)} are accepted without a dispute.`;
    case "auto_execute_below":
      return `The team acts on its own up to ${inr(params.value ?? 0)}; above that it asks you.`;
    case "grace_pct":
      return `Allow ${params.value}% grace${params.auto_limit ? `, and settle on its own when the rest is under ${inr(params.auto_limit)}` : ""}.`;
  }
  return "";
}
