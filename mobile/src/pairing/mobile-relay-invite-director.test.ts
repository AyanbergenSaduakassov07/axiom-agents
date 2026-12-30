import { describe, expect, it, vi } from 'vitest'
import { createMobileRelayClientPlatform } from '../transport/encryption/mobile-relay-client-platform'
import {
  RelayDirectorMoveNotNewerError,
  resolvePairingInviteThroughDirector
} from './mobile-relay-invite-director'

class FakeSocket {
  sent: string[] = []
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  send(value: string): void {
    this.sent.push(value)
  }
  close(): void {}
}

const relay = {
  v: 1 as const,
  directorUrl: 'https://relay.example.com',
  cellUrl: 'https://relay-c1.example.com',
  assignmentEpoch: 7,
  relayHostId: 'AbCdEf0123_-xyZ9',
  inviteToken: 'abcdefghijklmnopqrstuvwxyzABCDEFGH012345678',
  inviteExpiresAt: Date.now() + 300_000,
  e2eeFraming: 2 as const
}

vi.mock('../transport/encryption/e2ee-v2-host-latch', () => ({ latchHostToE2EEV2: vi.fn() }))

describe('pairing invite director resolution', () => {
  it('never opens a socket to an upstream relay cell', () => {
    const createSocket = vi.fn()
    expect(() =>
      createMobileRelayClientPlatform(createSocket).createSocket(
        'wss://relay-c1.onorca.dev/v1/connect/x',
        { onOpen: vi.fn(), onMessage: vi.fn(), onError: vi.fn(), onClose: vi.fn() }
      )
    ).toThrow('Upstream services are turned off')
    expect(createSocket).not.toHaveBeenCalled()
  })

  it('never dials an upstream director', async () => {
    let dialed = false
    await expect(
      resolvePairingInviteThroughDirector({
        relay: { ...relay, directorUrl: 'https://relay.onorca.dev' },
        createSocket: () => {
          dialed = true
          return new FakeSocket() as unknown as WebSocket
        }
      })
    ).rejects.toThrow('Upstream services are turned off')
    expect(dialed).toBe(false)
  })

  it('authenticates only to the configured director and accepts a strictly newer move', async () => {
    const socket = new FakeSocket()
    let url = ''
    const resolving = resolvePairingInviteThroughDirector({
      relay,
      createSocket: (value) => {
        url = value
        return socket as unknown as WebSocket
      }
    })
    socket.onopen?.()
    expect(url).toBe('wss://relay.example.com/v1/connect/AbCdEf0123_-xyZ9')
    expect(JSON.parse(socket.sent[0]!)).toEqual({
      type: 'relay-auth',
      v: 1,
      mode: 'connect',
      credential: relay.inviteToken
    })
    socket.onmessage?.({
      data: JSON.stringify({
        type: 'relay-moved',
        v: 1,
        cellUrl: 'https://relay-c2.example.com',
        assignmentEpoch: 8
      })
    })

    await expect(resolving).resolves.toMatchObject({
      cellUrl: 'https://relay-c2.example.com',
      assignmentEpoch: 8
    })
  })

  it('rejects malformed moves with untrusted extra fields', async () => {
    const socket = new FakeSocket()
    const resolving = resolvePairingInviteThroughDirector({
      relay,
      createSocket: () => socket as unknown as WebSocket
    })
    socket.onmessage?.({
      data: JSON.stringify({
        type: 'relay-moved',
        v: 1,
        cellUrl: 'https://relay-c2.example.com',
        assignmentEpoch: 8,
        targetFromCell: true
      })
    })

    await expect(resolving).rejects.toThrow(/invalid relay director move/)
  })

  it('describes a same-epoch move without accepting it', async () => {
    const socket = new FakeSocket()
    const resolving = resolvePairingInviteThroughDirector({
      relay,
      createSocket: () => socket as unknown as WebSocket
    })
    socket.onmessage?.({
      data: JSON.stringify({
        type: 'relay-moved',
        v: 1,
        cellUrl: relay.cellUrl,
        assignmentEpoch: relay.assignmentEpoch
      })
    })

    const error = await resolving.catch((value: unknown) => value)
    expect(error).toBeInstanceOf(RelayDirectorMoveNotNewerError)
    expect(error).toMatchObject({
      cellUrl: relay.cellUrl,
      assignmentEpoch: relay.assignmentEpoch,
      currentCellUrl: relay.cellUrl,
      currentAssignmentEpoch: relay.assignmentEpoch
    })
  })
})
