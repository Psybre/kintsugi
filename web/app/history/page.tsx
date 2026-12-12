import { HistoryList } from "@/components/history-list";
import { PageShell } from "@/components/page-shell";

export default function HistoryPage() {
  return (
    <PageShell eyebrow="Public memory" title="The vessel keeps every scar.">
      <HistoryList />
    </PageShell>
  );
}
