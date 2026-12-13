import { HistoryList } from "@/components/history-list";
import { PageShell } from "@/components/page-shell";

export default function HistoryPage() {
  return (
    <PageShell eyebrow="Public memory" title="The vessel keeps every scar."
      lede="Each shard's life, rebuilt from public storage and Arc events: when it was stored, when it broke, and who brought it back.">
      <HistoryList />
    </PageShell>
  );
}
