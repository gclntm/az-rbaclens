import { StatusTile, StatusTiles } from "@/components/PageTemplate";
import { useWork } from "@/hooks/useWork";

function n(count: number, one: string, many: string): string {
  return `${count.toLocaleString()} ${count === 1 ? one : many}`;
}

/**
 * Home's first row: what waits for you, each one click from its work. Decide (your
 * reviews), act (your to-dos), look (high-priority reasons) and what changed since
 * you last looked. The side menu shows the same counts.
 */
export default function YourWork() {
  const w = useWork();
  return (
    <StatusTiles>
      <StatusTile
        tone={w.decide > 0 ? "warn" : "ok"}
        icon="reviews"
        label="Decide"
        value={w.decide > 0 ? n(w.decide, "item", "items") : "Nothing waiting"}
        note={w.decide > 0 ? "In your reviews this month" : "Your reviews are done"}
        to={w.decideRound ? `/reviews/${w.decideRound}` : "/reviews"}
      />
      <StatusTile
        tone={w.overdue > 0 ? "danger" : w.todos > 0 ? "warn" : "ok"}
        icon="todo"
        label="Act"
        value={w.todos > 0 ? n(w.todos, "to-do", "to-dos") : "Nothing to do"}
        note={w.overdue > 0 ? `${w.overdue} overdue` : "Changes to make in Azure"}
        to="/todos"
      />
      <StatusTile
        tone={w.look > 0 ? "warn" : "ok"}
        icon="look"
        label="Look"
        value={w.look > 0 ? n(w.look, "grant", "grants") : "Nothing high"}
        note="With a high-priority reason, still open"
        to="/findings?severity=high"
      />
      <StatusTile
        tone="info"
        icon="changes"
        label="Changes"
        value={w.changes > 0 ? n(w.changes, "change", "changes") : "Nothing new"}
        note="Since you last looked"
        to="/changes"
      />
    </StatusTiles>
  );
}
