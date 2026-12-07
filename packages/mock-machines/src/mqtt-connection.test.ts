import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import { getMqttUrl, waitForMqttConnection } from './mqtt-connection'

class MockMqttClient extends EventEmitter {
  connected = false
}

describe('waitForMqttConnection', () => {
  it('uses MQTT_URL when configured', () => {
    expect(getMqttUrl({ MQTT_URL: 'ssl://broker.example.com:8883' })).toBe(
      'ssl://broker.example.com:8883'
    )
  })

  it('falls back to the public secure MQTT broker', () => {
    expect(getMqttUrl({})).toBe('mqtts://broker.emqx.io:8883')
  })

  it('resolves when the client connected before the wait began', async () => {
    const client = new MockMqttClient()
    client.connected = true

    await expect(waitForMqttConnection(client)).resolves.toBeUndefined()
  })

  it('waits for a future connection event', async () => {
    const client = new MockMqttClient()
    const connection = waitForMqttConnection(client)

    client.emit('connect')

    await expect(connection).resolves.toBeUndefined()
  })

  it('rejects when the client emits an error before connecting', async () => {
    const client = new MockMqttClient()
    const connection = waitForMqttConnection(client)
    const error = new Error('connection failed')

    client.emit('error', error)

    await expect(connection).rejects.toBe(error)
  })
})
