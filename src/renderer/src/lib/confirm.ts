import { ask } from '@tauri-apps/plugin-dialog'

/** `safe` is for a question that loses nothing either way (install an update,
 *  restore edits): it gets a plain dialog, not a warning. */
export function confirm(message: string, ok = 'OK', safe = false, cancel = 'Cancel'): Promise<boolean> {
  const [title, ...rest] = message.split('\n\n')
  return ask(rest.join('\n\n') || title, { title: rest.length ? title : 'Résumière', kind: safe ? 'info' : 'warning', okLabel: ok, cancelLabel: cancel })
}
