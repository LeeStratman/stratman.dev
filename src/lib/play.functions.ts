import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { hexclaveServerApp } from '@/lib/hexclave.server'
import { getService, services } from '@/lib/strattyverse'
import {
  addEntitlement,
  addEntitlements,
  getEntitlements,
} from '@/lib/entitlements'

// Rejecting unknown slugs at the boundary means a stray value can't write junk rows.
const serviceSlugSchema = z
  .string()
  .refine((slug) => getService(slug) !== undefined, {
    message: `Unknown service slug. Expected one of: ${services
      .map((service) => service.slug)
      .join(', ')}`,
  })

export const getMyEntitlements = createServerFn({ method: 'GET' }).handler(
  async (): Promise<string[]> => {
    const user = await hexclaveServerApp.getUser()
    if (!user) return []
    return getEntitlements(user.id)
  },
)

export const unlockService = createServerFn({ method: 'POST' })
  .validator(serviceSlugSchema)
  .handler(async ({ data: slug }) => {
    const user = await hexclaveServerApp.getUser()
    if (!user) return
    await addEntitlement(user.id, slug)
  })

export const unlockAll = createServerFn({ method: 'POST' }).handler(async () => {
  const user = await hexclaveServerApp.getUser()
  if (!user) return
  await addEntitlements(
    user.id,
    services.map((service) => service.slug),
  )
})
