import { createApp, dispatchOutboxOnce } from './app.js'
import { loadConfig } from './config.js'
import { openDatabase } from './database.js'
import { createMailer } from './mail.js'

const config = loadConfig()
const db = openDatabase(config)
const mailer = createMailer(config)
const app = createApp({ db, config, mailer })
const server = app.listen(config.port, () => {
  console.info(`[api] listening on port ${config.port}`)
})

const outboxTimer = setInterval(() => {
  void dispatchOutboxOnce(db, mailer)
}, 5_000)
outboxTimer.unref()
void dispatchOutboxOnce(db, mailer)

function shutdown(): void {
  clearInterval(outboxTimer)
  server.close(() => {
    db.close()
    process.exit(0)
  })
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
