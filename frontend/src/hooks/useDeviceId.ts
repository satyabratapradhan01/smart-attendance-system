import { useState } from 'react'
import { getOrCreateDeviceId } from '../lib/device'

export function useDeviceId(): string {
  const [deviceId] = useState<string>(() => getOrCreateDeviceId())
  return deviceId
}
