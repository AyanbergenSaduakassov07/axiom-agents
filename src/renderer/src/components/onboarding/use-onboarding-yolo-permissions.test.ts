import { expect, it } from 'vitest'
import { savedYoloPermissions } from './use-onboarding-yolo-permissions'

it('shows Yolo off while settings load', () => {
  expect(savedYoloPermissions(undefined)).toBe(false)
})
