import { useCallback, useEffect, useState } from 'react'

export interface GeoCoords {
  latitude: number
  longitude: number
  accuracy: number
}

export function useGeolocation() {
  const [coords, setCoords] = useState<GeoCoords | null>(null)
  const [error, setError] = useState<string | null>(() =>
    'geolocation' in navigator ? null : 'Geolocation is not supported by this browser.',
  )
  const [loading, setLoading] = useState<boolean>(() => 'geolocation' in navigator)

  const refresh = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        })
        setLoading(false)
      },
      (err) => {
        setError(`GPS error: ${err.message}`)
        setLoading(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    )
  }, [])

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      return
    }
    let active = true
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!active) return
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        })
        setError(null)
        setLoading(false)
      },
      (err) => {
        if (!active) return
        setError(`GPS error: ${err.message}`)
        setLoading(false)
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    )
    return () => {
      active = false
    }
  }, [])

  return { coords, error, loading, refresh }
}
