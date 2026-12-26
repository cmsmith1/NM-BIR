/**
 * Which on-screen NM framesets share a cine frame index.
 *
 * Cornerstone cine links viewports only when they show the same dynamic
 * volume. These framesets are stacks. Two stacks step together when they have
 * the same frame count. Different counts stay independent, so a short gated
 * run is not locked to a longer one.
 */

export type NmCineViewport = {
  viewportId: string;
  frameCount: number;
  /** When several tiles share one frameset, they are left out of cine sync. */
  displaySetInstanceUID?: string;
};

export function planNmCineSync(viewports: NmCineViewport[]): Map<string, string | null> {
  const assignments = new Map<string, string | null>();
  const byCount = new Map<number, string[]>();
  const uidCounts = new Map<string, number>();

  for (const viewport of viewports) {
    const uid = viewport.displaySetInstanceUID;
    if (uid) {
      uidCounts.set(uid, (uidCounts.get(uid) ?? 0) + 1);
    }
  }

  for (const viewport of viewports) {
    assignments.set(viewport.viewportId, null);
    if (!Number.isInteger(viewport.frameCount) || viewport.frameCount < 2) {
      continue;
    }
    const uid = viewport.displaySetInstanceUID;
    if (uid && (uidCounts.get(uid) ?? 0) > 1) {
      // Grid Display tiles of one frameset stay on fixed frames.
      continue;
    }
    const group = byCount.get(viewport.frameCount) ?? [];
    group.push(viewport.viewportId);
    byCount.set(viewport.frameCount, group);
  }

  for (const [frameCount, viewportIds] of byCount) {
    if (viewportIds.length < 2) {
      continue;
    }
    const syncId = `nm-cine-${frameCount}`;
    for (const viewportId of viewportIds) {
      assignments.set(viewportId, syncId);
    }
  }

  return assignments;
}
