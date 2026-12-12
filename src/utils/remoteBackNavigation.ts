export type RemoteBackAction =
  | 'exit'
  | 'dismiss-dialog'
  | 'blur-input'
  | 'settings-menu'
  | 'home';

export function resolveRemoteBackAction(input: {
  activeTab: string;
  settingsSubView: string;
  dialogOpen: boolean;
  editableTarget: boolean;
}): RemoteBackAction {
  if (input.dialogOpen) return 'dismiss-dialog';
  if (input.editableTarget) return 'blur-input';
  if (input.activeTab === 'config' && input.settingsSubView !== 'menu') return 'settings-menu';
  if (input.activeTab !== 'inicio') return 'home';
  return 'exit';
}
