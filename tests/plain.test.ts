import { expect, test } from 'vitest'
import { plain } from '../src/renderer/src/lib/plain'

test('system errors are said in plain words', () => {
  expect(plain('Permission denied (os error 13)')).toBe('You don’t have permission to use that file or its folder.')
  expect(plain('Could not save Base.resume: No space left on device (os error 28)')).toBe('Could not save Base.resume: the disk is full.')
  expect(plain('Could not open Base.resume: Operation not permitted (os error 1)')).toMatch(/^Could not open Base\.resume: this Mac doesn’t allow it\. .*Files and Folders\.$/)
  expect(plain("Couldn't check for updates: error sending request for url (https://example.com/latest.json)")).toBe("Couldn't check for updates: there was no answer from the internet. Check that you’re online.")
  expect(plain('File name too long (os error 63)')).toBe('File name too long.')
})

test('what is already in plain words stays as it is', () => {
  for (const e of ['EXISTS', 'Error: cancelled', '“Base.resume” already exists here.', 'That file is too large to be a resume.', '']) expect(plain(e)).toBe(e)
})
