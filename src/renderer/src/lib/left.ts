/** What was typed into a window that was closed before it was of any use: by Escape, or a click beside it. It is there
 *  again when that window comes back, as long as the app runs. */
const left = new Map<string, unknown>()

export const leave = (window: string, typed: unknown): void => void left.set(window, typed)
export const leftIn = <T>(window: string): T | undefined => left.get(window) as T | undefined
/** In that window, or in all of them. */
export const forgetLeft = (window?: string): void => (window ? void left.delete(window) : left.clear())
