export function consumeLabel(workType) {
  if (workType === 'book') {
    return { addLabel: 'Mark as Read', addedLabel: '✓ Read' };
  }
  return { addLabel: 'Mark as Watched', addedLabel: '✓ Watched' };
}
