import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import React from 'react';
import { toast } from 'sonner';
import { Button } from '@aiostreams/ui/button';
import { Modal } from '@aiostreams/ui/modal';
import { tvLayout } from '@/lib/device';
import type { AppUpdates } from '@/lib/hosts';
import { applyLabel, updateStatus } from '@/lib/hosts/shell/updates';

/** Offered once a run; Settings keeps offering them. */
const offered = new Set<string>();

export function UpdatePrompt({ updates }: { updates: AppUpdates }) {
  const update = updates.useStatus();
  // Offered as soon as it's found; where the app downloads on Install, that waits for it.
  const offer =
    update?.state === 'ready' || update?.state === 'available' ? update : null;
  const [asking, setAsking] = React.useState(false);
  React.useEffect(() => {
    if (!offer || offered.has(offer.version ?? '')) return;
    offered.add(offer.version ?? '');
    // A remote can't reach a toast.
    if (tvLayout()) {
      setAsking(true);
      return;
    }
    toast.custom(
      (id) => (
        <UpdateCard updates={updates} onLater={() => toast.dismiss(id)} />
      ),
      { duration: Infinity }
    );
  }, [offer, updates]);
  const busy = update?.state === 'downloading';
  return (
    <Modal
      data-ui="dialog"
      data-name="update"
      open={asking}
      onOpenChange={(open) => !open && setAsking(false)}
      title={update?.state === 'ready' ? t`Update ready` : t`Update available`}
      description={updateStatus(update, updates)}
      contentClass="max-w-md"
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          intent="gray-outline"
          className="rounded-full"
          onClick={() => setAsking(false)}
        >
          <Trans>Later</Trans>
        </Button>
        <Button
          intent="white"
          className="rounded-full"
          autoFocus
          loading={busy}
          // Stays open over the download, then Android's installer takes over.
          onClick={() => updates.apply()}
        >
          {applyLabel(updates)}
        </Button>
      </div>
    </Modal>
  );
}

function UpdateCard({
  updates,
  onLater,
}: {
  updates: AppUpdates;
  onLater(): void;
}) {
  const update = updates.useStatus();
  const text = updateStatus(update, updates);
  return (
    <div data-ui="update-toast" className="w-full space-y-3">
      <div>
        <p className="font-semibold">
          {update?.state === 'ready' ? (
            <Trans>Update ready</Trans>
          ) : (
            <Trans>Update available</Trans>
          )}
        </p>
        <p className="mt-1 text-xs font-normal text-[--muted] [overflow-wrap:anywhere]">
          {text}
        </p>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          size="sm"
          intent="gray-subtle"
          className="rounded-full"
          onClick={onLater}
        >
          <Trans>Later</Trans>
        </Button>
        <Button
          size="sm"
          intent="white"
          className="rounded-full"
          loading={update?.state === 'downloading'}
          onClick={updates.apply}
        >
          {applyLabel(updates)}
        </Button>
      </div>
    </div>
  );
}
