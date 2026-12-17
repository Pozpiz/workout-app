import type { Workout } from '../domain/types'
import { parseGpx } from './gpx'
import { parseTcx } from './tcx'

export const ACCEPTED_FILES = '.fit,.gpx,.tcx'

/** Stable id so the same file uploaded twice is not counted twice. */
export function workoutId(w: Omit<Workout, 'id'>): string {
  return `${w.start}|${w.sport}|${Math.round(w.durationSec / 60)}`
}

export async function importFile(file: { name: string; arrayBuffer(): Promise<ArrayBuffer> }): Promise<Workout[]> {
  const ext = file.name.toLowerCase().split('.').pop()
  const buffer = await file.arrayBuffer()
  let parsed: Omit<Workout, 'id'>[]
  switch (ext) {
    case 'fit':
      // The FIT decoder is big, so it only loads the first time a .fit file is picked.
      parsed = await (await import('./fit')).parseFit(buffer, file.name)
      break
    case 'gpx':
      parsed = [parseGpx(new TextDecoder().decode(buffer), file.name)]
      break
    case 'tcx':
      parsed = [parseTcx(new TextDecoder().decode(buffer), file.name)]
      break
    default:
      throw new Error(`${file.name}: only .fit, .gpx and .tcx files are supported for now.`)
  }
  return parsed.filter((w) => w.durationSec > 0).map((w) => ({ ...w, id: workoutId(w) }))
}
