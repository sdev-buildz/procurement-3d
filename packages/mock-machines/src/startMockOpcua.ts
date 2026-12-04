import { startMockCuringOpcUaServer } from './opcUaServer'

startMockCuringOpcUaServer().catch((err) => {
  console.error('Error starting mock OPC UA server:', err)
  process.exit(1)
})
