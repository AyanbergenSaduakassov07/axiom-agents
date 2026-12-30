import { describe, expect, it, vi } from 'vitest'

const { platform, getDevicePushTokenAsync, addListener } = vi.hoisted(() => ({
  platform: { OS: 'android' },
  getDevicePushTokenAsync: vi.fn(async () => ({ type: 'ios', data: 'apns' })),
  addListener: vi.fn(() => ({ remove: () => {} }))
}))

vi.mock('react-native', () => ({ Platform: platform }))
vi.mock('expo-notifications', () => ({
  getDevicePushTokenAsync,
  addPushTokenListener: addListener
}))

import { addPushTokenListener, getDevicePushToken } from './push-token'

// Catches an Android phone registering with the upstream vendor's Firebase project.
describe('native push token', () => {
  it('is unavailable on Android without asking the OS', async () => {
    await expect(getDevicePushToken()).resolves.toBeNull()
    addPushTokenListener(() => {})

    expect(getDevicePushTokenAsync).not.toHaveBeenCalled()
    expect(addListener).not.toHaveBeenCalled()
  })

  it('still reads the APNs token on iOS', async () => {
    platform.OS = 'ios'
    await expect(getDevicePushToken()).resolves.toMatchObject({ platform: 'ios', token: 'apns' })
  })
})
