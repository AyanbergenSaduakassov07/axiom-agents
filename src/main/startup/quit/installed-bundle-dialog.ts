import type { MessageBoxOptions } from 'electron'
import { translateMain } from '../../i18n/main-i18n'

export function installedBundleDialog(detail: string): MessageBoxOptions {
  return {
    type: 'info',
    buttons: [
      translateMain('installedBundleReplaced.restart', 'Restart Axiom Agents'),
      translateMain('installedBundleReplaced.later', 'Later')
    ],
    defaultId: 0,
    cancelId: 1,
    title: translateMain('installedBundleReplaced.title', 'Axiom Agents was updated on disk'),
    message: translateMain(
      'installedBundleReplaced.message',
      'Axiom Agents was updated on this computer while it was running.'
    ),
    detail
  }
}
