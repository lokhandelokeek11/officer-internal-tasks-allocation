import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { getData } from '@/lib/api'
import type { Session } from '@/types'

export function useSession() {
  return useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      try {
        return await getData<Session>('/auth/me')
      } catch (error) {
        if (axios.isAxiosError(error) && error.response?.status === 401) return null
        throw error
      }
    },
    retry: false,
    staleTime: 30_000,
  })
}
