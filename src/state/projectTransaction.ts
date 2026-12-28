import type { ProjectAction, ProjectMutationAction, ProjectDraftGuard } from './actions';

export function projectTransaction<T>(
  dispatch: (action: ProjectAction) => unknown,
  label: string,
  build: (dispatch: (action: ProjectAction) => void) => T,
  guard?: ProjectDraftGuard,
): T | undefined {
  const actions: ProjectMutationAction[] = [];
  const result = build(action => {
    if (action.type === 'APPLY_PROJECT_TRANSACTION') {
      if (action.payload.guard) throw Error('Guarded draft operations cannot be nested.');
      actions.push(...action.payload.actions);
    }
    else actions.push(action);
  });
  if (result && typeof (result as any).then === 'function') throw Error('Project transactions must be synchronous. Prepare asynchronous work before starting the transaction.');
  if (actions.length && dispatch({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label, actions, ...(guard ? { guard } : {}) } }) === false) return undefined;
  return result;
}
