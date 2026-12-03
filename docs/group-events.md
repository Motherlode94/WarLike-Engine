# CORE.02 — Group event delivery through shared Event Bus

Extend the existing event bus with Events.SendToGroup(tag, name, value). Snapshot active tagged recipients, deduplicate IDs, copy payloads, and reject overflow atomically. Existing subscriptions and delivery order preserved. WarScript call registry exposes the method; Blueprint/WarNode dedicated nodes, C# native bindings and browser certification remain pending.
