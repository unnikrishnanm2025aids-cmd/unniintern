import 'dotenv/config'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createApp, getAllowedOrigins } from './app.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'
import { attachSocketServer } from './services/socketServer.js'

let server
let io
let shuttingDown = false

export async function startServer() {
  await connectDatabase()
  const app = createApp()
  server = createServer(app)
  io = attachSocketServer(server, getAllowedOrigins())
  app.set('io', io)
  const port = Number(process.env.PORT || 8000)
  const host = process.env.HOST || '0.0.0.0'

  try {
    server = await new Promise((resolve, reject) => {
      const listener = server
      listener.once('error', reject)
      listener.listen(port, host, () => resolve(listener))
    })
  } catch {
    io.close()
    await disconnectDatabase()
    throw new Error('HTTP server failed to start. Check that PORT is available.')
  }
  console.info(`PulseWorks API listening on port ${port}.`)
  return server
}

export async function shutdown(signal = 'shutdown') {
  if (shuttingDown) return
  shuttingDown = true
  console.info(`Shutting down (${signal}).`)

  try {
    if (io) {
      await new Promise((resolve) => io.close(resolve))
    } else if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    }
  } catch {
    console.error('Graceful shutdown failed.')
    process.exitCode = 1
  } finally {
    try {
      await disconnectDatabase()
    } catch {
      console.error('Database shutdown failed.')
      process.exitCode = 1
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  startServer().catch((error) => {
    console.error(`PulseWorks API startup failed: ${error.message}`)
    process.exitCode = 1
  })

  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}
