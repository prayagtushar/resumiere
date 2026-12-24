/**
 * Names for the form's fields, so a check or tip can point at one. The form
 * puts the same name on the field as `data-at`:
 *   basics.email · <id>.title · <entry id>.bullet.2 · add (the "add a section" row)
 */
export const place = (id: string, field: string): string => `${id}.${field}`
export const bulletPlace = (entryId: string, index: number): string => `${entryId}.bullet.${index}`
