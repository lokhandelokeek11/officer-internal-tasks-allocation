import { createApp } from './app'
import { config } from './config'

const app = createApp()

if (!process.env.VERCEL) {
  app.listen(config.port, () => {
    console.log(`OfficeTrack API listening on http://localhost:${config.port}`)
  })
}

export default app
