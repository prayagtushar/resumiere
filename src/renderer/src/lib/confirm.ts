import { ask } from '@tauri-apps/plugin-dialog'

export function confirm(message: string, ok = 'OK'): Promise<boolean> {
  const [title, ...rest] = message.split('\n\n')
  return ask(rest.join('\n\n') || title, { title: rest.length ? title : 'Résumière', kind: 'warning', okLabel: ok, cancelLabel: 'Cancel' })
}
