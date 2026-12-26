import { ask, message } from '@tauri-apps/plugin-dialog'

/** The first paragraph is the question, the rest explains it. While quitting, macOS isn't kept waiting for a person. */
function parts(text: string): { title: string; body: string } {
  void window.api.holdQuit().catch(() => {})
  const [title, ...rest] = text.split('\n\n')
  return rest.length ? { title, body: rest.join('\n\n') } : { title: 'Résumière', body: title }
}

/** `safe` is for a question that loses nothing either way (install an update,
 *  restore edits): it gets a plain dialog, not a warning. */
export function confirm(text: string, ok = 'OK', safe = false, cancel = 'Cancel'): Promise<boolean> {
  const { title, body } = parts(text)
  return ask(body, { title, kind: safe ? 'info' : 'warning', okLabel: ok, cancelLabel: cancel })
}

/** What every Mac app asks before unsaved changes go. */
export async function askToSave(text: string): Promise<'save' | 'drop' | 'stay'> {
  const { title, body } = parts(text)
  const buttons = { yes: 'Save', no: 'Don’t Save', cancel: 'Cancel' }
  const answer = await message(body, { title, kind: 'warning', buttons })
  return answer === buttons.yes ? 'save' : answer === buttons.no ? 'drop' : 'stay'
}
