import { readCheckoutState, SessionError, withIdleCheckout } from '../../agents/reversa/scripts/session-state.mjs';

function report(chalk, error) {
  if (!(error instanceof SessionError)) throw error;
  const { active, path } = error.details;
  let reason;
  switch (error.code) {
    case 'foreign_owner':
      reason = [
        `Reversa flow ${active.flow} is open in the session ${active.owner.harness}/${active.owner.session}${active.agent ? ` (at ${active.agent})` : ''}. No installation changes were applied.`,
        '  In that session, ask the agent to save progress and release the Reversa flow, then run this command again.',
        '  After a successful update, resume from the saved checkpoint with a new claim.',
        '  If that session is closed, open an agent in this project and ask it to take over the Reversa flow and release it.',
      ].join('\n');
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
