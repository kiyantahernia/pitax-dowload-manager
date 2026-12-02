process.noAsar = true
import { build } from 'electron-builder'

console.log('Packaging PitaXDM for Windows...')
try {
  const result = await build({
    config: 'electron-builder.yml'
  })
  console.log('Successfully packaged:', result)
} catch (err) {
  console.error('Packaging error:', err)
  process.exit(1)
}
