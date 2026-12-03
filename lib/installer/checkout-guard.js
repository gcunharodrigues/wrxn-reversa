import { readCheckoutState, SessionError, withIdleCheckout } from '../../agents/reversa/scripts/session-state.mjs';

function report(chalk, error) {
  if (!(error instanceof SessionError)) throw error;
  const { active, path } = error.details;
  let reason;
  switch (error.code) {
    case 'foreign_owner':
      reason = `Reversa flow ${active.flow} belongs to ${active.owner.harness}/${active.owner.session}. Finish or release it first.`;
      break;
    case 'busy':
      reason = `Reversa checkout is busy (${path}). No installation changes were applied.`;
      break;
    case 'stale_content':
      reason = 'Reversa state changed since the preview. Review the command again.';
      break;
    default:
      reason = `Cannot use Reversa control state (${error.code}${path ? `: ${path}` : ''}).`;
  }
  console.log(chalk.yellow(`  ${reason}`));
}

export function idlePreview(root, chalk) {
  try {
    const snapshot = readCheckoutState(root);
    if (snapshot.state.active) throw new SessionError('foreign_owner', { active: snapshot.state.active });
    return snapshot;
  } catch (error) {
    report(chalk, error);
    return null;
  }
}

export async function applyWhenIdle(root, preview, chalk, callback, options) {
  try {
    await withIdleCheckout(root, preview.stateHash, callback, options);
    return true;
  } catch (error) {
    report(chalk, error);
    return false;
  }
}
