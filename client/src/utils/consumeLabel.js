// Per-type labels for "I've finished this work" actions on the Saved for
// Later list. The verb-ask (`addLabel`) is unified across types — "finished"
// reads naturally for both watching and reading. The confirmed-state badge
// (`addedLabel`) keeps per-type vocabulary since it's informational rather
// than asking the user to take an action.

export function consumeLabel(workType) {
  if (workType === 'book') {
    return { addLabel: 'Mark as Finished', addedLabel: '✓ Read' };
  }
  return { addLabel: 'Mark as Finished', addedLabel: '✓ Watched' };
}
