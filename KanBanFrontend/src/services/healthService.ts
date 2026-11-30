import { api } from './api'

interface HealthCheckResponse {
  message: string
}

export const healthService = {
  async check(): Promise<string> {
    const response = await api.get<HealthCheckResponse>('/api/health')
    return response.message
  },
}
