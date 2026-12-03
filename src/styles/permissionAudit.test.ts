// Covers R10.5: no device permission requests
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()

function collect(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      out.push(...collect(full))
    } else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      out.push(full)
    }
  }
  return out
}

const files: string[] = [join(root, 'index.html'), ...collect(join(root, 'src'))]

const forbidden = [
  'navigator.geolocation',
  'getCurrentPosition',
  'watchPosition',
  'mediaDevices',
  'getUserMedia',
  'navigator.permissions',
  'Notification.requestPermission',
  'requestMIDIAccess',
  'navigator.bluetooth',
  'navigator.usb',
  'DeviceOrientationEvent.requestPermission',
]

describe('permission audit', () => {
  it('has no device permission API usage in source or index.html', () => {
    const hits: string[] = []
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      for (const pattern of forbidden) {
        if (text.includes(pattern)) hits.push(`${file}: ${pattern}`)
      }
    }
    expect(hits, `Forbidden permission APIs found:\n${hits.join('\n')}`).toEqual([])
  })

  it('map views do not enable any geolocation feature', () => {
    for (const name of ['MapView.tsx', 'GoogleMapView.tsx']) {
      const text = readFileSync(join(root, 'src', 'components', 'map', name), 'utf8')
      expect(text.toLowerCase()).not.toContain('geolocation')
    }
  })
})
