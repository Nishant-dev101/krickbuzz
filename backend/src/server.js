import http from 'http'
import { config } from './config.js'
import { connectDB } from './db.js'
import { createApp } from './app.js'
import { attachHub } from './realtime/hub.js'
import { startSimulator } from './simulator/runner.js'

await connectDB()

const app = createApp()
const server = http.createServer(app)
attachHub(server)

server.listen(config.port, () => {
  console.log('server running on', config.port)
  if (process.env.SIMULATOR !== 'off') startSimulator()
})
