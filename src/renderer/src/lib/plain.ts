/** What the system says went wrong, and how to say that to a person. */
const SAID: [RegExp, string][] = [
  [/Operation not permitted \(os error 1\)/, 'this Mac doesn’t allow it. The file may be locked, or Résumière may not be let into its folder: see System Settings → Privacy & Security → Files and Folders'],
  [/Permission denied \(os error 13\)/, 'you don’t have permission to use that file or its folder'],
  [/(?:No space left on device|Disk quota exceeded) \(os error \d+\)/, 'the disk is full'],
  [/Read-only file system \(os error 30\)/, 'nothing can be saved on that disk'],
  [/No such file or directory \(os error 2\)/, 'it isn’t there any more'],
  [/error sending request for url \(.*?\)/, 'there was no answer from the internet. Check that you’re online']
]

/** An error in words anyone can read. One without a better wording loses only its number. */
export function plain(e: unknown): string {
  const [said, words] = SAID.find(([r]) => r.test(String(e))) ?? [/ \(os error \d+\)/, '']
  const text = String(e).replace(said, words)
  return text === String(e) ? text : `${text[0].toUpperCase()}${text.slice(1).replace(/([^.])$/, '$1.')}`
}
