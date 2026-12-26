import axios from 'axios'
import { api } from './api'

/**
 * Downloads an Excel file via Axios with credentials and extracts JSON error messages
 * cleanly when the server returns an error blob.
 */
export async function downloadExcelBlob(
  endpoint: string,
  fallbackFilename: string,
): Promise<void> {
  try {
    const res = await api.get<Blob>(endpoint, { responseType: 'blob' })

    const disposition = res.headers['content-disposition'] as string | undefined
    const filenameMatch = disposition?.match(/filename="?([^"]+)"?/i)
    const filename = filenameMatch?.[1] ?? fallbackFilename

    const url = window.URL.createObjectURL(res.data)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.URL.revokeObjectURL(url)
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
      let serverError: string | undefined
      try {
        const text = await err.response.data.text()
        const parsed = JSON.parse(text) as { error?: string }
        serverError = parsed.error
      } catch {
        serverError = undefined
      }
      if (serverError) {
        throw new Error(serverError, { cause: err })
      }
    }
    throw new Error('Failed to download Excel report', { cause: err })
  }
}
