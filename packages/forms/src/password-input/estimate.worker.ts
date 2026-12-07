import { estimatePassword } from '@palmui/forms/password'
import type { StrengthRequest, StrengthResponse } from '@palmui/forms'

const scope = globalThis as unknown as { onmessage: ((event: MessageEvent<StrengthRequest>) => void) | null; postMessage(response: StrengthResponse): void }
scope.onmessage = ({ data }) => {
  try { scope.postMessage({ id: data.id, score: estimatePassword(data.value, data.userInputs) }) }
  catch { scope.postMessage({ id: data.id, error: true }) }
}
