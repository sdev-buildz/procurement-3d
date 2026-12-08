interface MqttConnectionClient {
  connected: boolean
  once(event: 'connect', listener: () => void): this
  once(event: 'error', listener: (error: Error) => void): this
  off(event: 'connect', listener: () => void): this
  off(event: 'error', listener: (error: Error) => void): this
}

export function getMqttUrl(
  environment: NodeJS.ProcessEnv = process.env
): string {
  return 'mqtts://broker.freemqtt.com:8883'
  const mqttUrl = environment['MQTT_URL']?.trim()
  return mqttUrl || 'mqtts://broker.emqx.io:8883'
}

/**
 * Waits for the MQTT client to connect before resolving.
 */
export function waitForMqttConnection(
  client: MqttConnectionClient
): Promise<void> {
  if (client.connected) return Promise.resolve()

  return new Promise<void>((resolve, reject) => {
    const onConnect = () => {
      client.off('error', onError)
      resolve()
    }
    const onError = (error: Error) => {
      client.off('connect', onConnect)
      reject(error)
    }

    client.once('connect', onConnect)
    client.once('error', onError)
  })
}
