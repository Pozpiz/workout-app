// @vitest-environment jsdom
import { FitBaseType, FitEncoder } from 'fit-file-parser'
import { describe, expect, it } from 'vitest'
import { normalizeSport } from '../domain/sports'
import { importFile } from '../importers'
import { parseGpx } from '../importers/gpx'
import { hrHistogram } from '../importers/hr'
import { parseTcx } from '../importers/tcx'

const file = (name: string, content: string | Uint8Array) => ({
  name,
  arrayBuffer: async () => {
    const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  },
})

const GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx creator="StravaGPX" version="1.1" xmlns="http://www.topografix.com/GPX/1/1"
  xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
 <metadata><time>2026-12-10T07:00:00Z</time></metadata>
 <trk>
  <name>Morning Run</name>
  <type>running</type>
  <trkseg>
   <trkpt lat="52.0000" lon="4.0000"><ele>10</ele><time>2026-12-10T07:00:00Z</time>
    <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>140</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
   <trkpt lat="52.0090" lon="4.0000"><ele>20</ele><time>2026-12-10T07:05:00Z</time>
    <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>150</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
   <trkpt lat="52.0180" lon="4.0000"><ele>15</ele><time>2026-12-10T07:10:00Z</time>
    <extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>160</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>
  </trkseg>
 </trk>
</gpx>`

const TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
 <Activities>
  <Activity Sport="Biking">
   <Id>2026-12-11T17:30:00.000Z</Id>
   <Lap StartTime="2026-12-11T17:30:00.000Z">
    <TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>15000</DistanceMeters>
    <AverageHeartRateBpm><Value>130</Value></AverageHeartRateBpm>
    <MaximumHeartRateBpm><Value>150</Value></MaximumHeartRateBpm>
   </Lap>
   <Lap StartTime="2026-12-11T18:00:00.000Z">
    <TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>16000</DistanceMeters>
    <AverageHeartRateBpm><Value>140</Value></AverageHeartRateBpm>
    <MaximumHeartRateBpm><Value>165</Value></MaximumHeartRateBpm>
   </Lap>
  </Activity>
 </Activities>
</TrainingCenterDatabase>`

/** A minimal FIT activity with one swim session, built with the library's encoder. */
function fitSwim(): Uint8Array {
  const start = new Date('2026-12-12T06:30:00Z')
  const enc = new FitEncoder()
  enc.writeMessage(0, [
    { number: 0, size: 1, baseType: FitBaseType.Enum, value: 4 }, // file_id.type = activity
    { number: 4, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(start) },
  ])
  enc.writeMessage(
    18,
    [
      { number: 5, size: 1, baseType: FitBaseType.Enum, value: 5 }, // sport = swimming
      { number: 2, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(start) }, // start_time
      { number: 8, size: 4, baseType: FitBaseType.Uint32, value: 2_400_000 }, // total_timer_time, ms
      { number: 9, size: 4, baseType: FitBaseType.Uint32, value: 200_000 }, // total_distance, cm
      { number: 16, size: 1, baseType: FitBaseType.Uint8, value: 128 }, // avg_heart_rate
    ],
    1,
  )
  // Heart rate every 10 seconds for the first 10 minutes: 125 bpm, then 155.
  for (let i = 0; i <= 60; i++)
    enc.writeMessage(
      20,
      [
        { number: 253, size: 4, baseType: FitBaseType.Uint32, value: FitEncoder.toFitTimestamp(new Date(start.getTime() + i * 10_000)) },
        { number: 3, size: 1, baseType: FitBaseType.Uint8, value: i < 30 ? 125 : 155 },
      ],
      2,
    )
  return enc.close()
}

describe('normalizeSport', () => {
  it.each([
    ['running', 'run'],
    ['Biking', 'bike'],
    ['VirtualRide', 'bike'],
    ['lap_swimming', 'swim'],
    ['open_water', 'swim'],
    ['strength_training', 'strength'],
    ['HKWorkoutActivityTypeHiking', 'hike'],
    ['indoor_rowing', 'row'],
    ['TrailRun', 'run'],
    ['Other', 'other'],
  ])('%s → %s', (label, sport) => expect(normalizeSport(label)).toBe(sport))
})

describe('GPX', () => {
  it('reads sport, duration, distance, climb and heart rate', () => {
    const w = parseGpx(GPX, 'morning.gpx')
    expect(w.sport).toBe('run')
    expect(w.name).toBe('Morning Run')
    expect(w.durationSec).toBe(600)
    expect(w.distanceM).toBeGreaterThan(1990)
    expect(w.distanceM).toBeLessThan(2010)
    expect(w.elevationGainM).toBe(10)
    expect(w.avgHr).toBe(150)
    expect(w.maxHr).toBe(160)
    // Readings 5 minutes apart count as pauses, so each gets at most 30s.
    expect(w.hrSeconds).toEqual({ '140': 30, '150': 30 })
  })
})

describe('TCX', () => {
  it('sums laps and time-weights heart rate', () => {
    const w = parseTcx(TCX, 'ride.tcx')
    expect(w.sport).toBe('bike')
    expect(w.durationSec).toBe(3600)
    expect(w.distanceM).toBe(31000)
    expect(w.avgHr).toBe(135)
    expect(w.maxHr).toBe(165)
  })
})

describe('FIT', () => {
  it('reads sessions from a FIT activity', async () => {
    const [w] = await importFile(file('swim.fit', fitSwim()))
    expect(w.sport).toBe('swim')
    expect(w.durationSec).toBe(2400)
    expect(w.distanceM).toBe(2000)
    expect(w.avgHr).toBe(128)
    expect(w.start).toBe('2026-12-12T06:30:00.000Z')
    expect(w.hrSeconds).toEqual({ '125': 300, '155': 300 })
  })
})

describe('heart-rate stream', () => {
  it('turns readings into seconds per 5-bpm band', () => {
    const t0 = Date.parse('2026-12-10T07:00:00Z')
    const samples = [
      ...Array.from({ length: 61 }, (_, i) => ({ t: t0 + i * 1000, hr: 131 })),
      ...Array.from({ length: 30 }, (_, i) => ({ t: t0 + (61 + i) * 1000, hr: 168 })),
    ]
    expect(hrHistogram(samples)).toEqual({ '130': 61, '165': 29 })
  })

  it('ignores files without enough readings', () => {
    expect(hrHistogram([{ t: 0, hr: 120 }])).toBeUndefined()
  })
})

describe('importFile', () => {
  it('gives the same id to the same workout so re-uploads are skipped', async () => {
    const [a] = await importFile(file('a.gpx', GPX))
    const [b] = await importFile(file('b.gpx', GPX))
    expect(a.id).toBe(b.id)
  })

  it('rejects unknown file types with a clear message', async () => {
    await expect(importFile(file('notes.txt', 'hi'))).rejects.toThrow(/only .fit, .gpx and .tcx/)
  })
})
