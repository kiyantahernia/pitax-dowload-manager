import * as fs from 'node:fs'
import * as path from 'node:path'
import { createLogoPng } from '../generate-icon.mjs'

const iconsDir = path.join(process.cwd(), 'chrome-extension', 'icons')
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true })
}

fs.writeFileSync(path.join(iconsDir, 'icon16.png'), createLogoPng(16, 16))
fs.writeFileSync(path.join(iconsDir, 'icon32.png'), createLogoPng(32, 32))
fs.writeFileSync(path.join(iconsDir, 'icon48.png'), createLogoPng(48, 48))
fs.writeFileSync(path.join(iconsDir, 'icon128.png'), createLogoPng(128, 128))
console.log('Chrome extension icons updated cleanly in:', iconsDir)
