import { Tray, Menu, nativeImage, BrowserWindow, app } from 'electron'

const TRAY_ICON_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACm0lEQVR42tWXT0sbQRjGE/CmqUgISCUUpJfoF7AHawk1PaVRsOBFCsa7PVtrz/Yb9BtY7MHE5G4OIf0CK5glYHZRD9uc8pf8e8szuMM02ck6WSXtwAuT2Xme95eZN+Fdn08ydL3k1/XS1COF3/fQoeulkK6Xtq+vje+meZM2zZuMx0jDC57w9rl84+jt7V2h0Wi0e70ePdaAFzzhjRyOJ4IHlvXb6Pf79FQD3siBXEPHDjrV5N1ul4UqxP1JhESAbRyRipGmaZRM7rHAXGUgF3Lyu0eRqNx5p9OhnZ2PND0dYIE51lRq4r4w/QCYQqWqfINms0mx2DsOgDnWVAZyIrcNkJkAQOb/AUDlir8QN4DB/Z4ANO2S9vc/0cHBZzJN0xUAe7AXGmg9AbRaLdra+sCSzMw8o42NTTIMQwqAZ9iDvViHFh5jA9TrdVpfj/FENkSxqA8BYE1MjoAWHp6u4Pw8Q4uLL/+CSCQ2KRp9y9cwx5qYHBpoPdcAiunsLDUEsbAQ5p8xH0wOzahClAJAlMvl6OjoK2WzWfZf7wQhCzE5tPCAFzxFICnA1VWRIpElZhYOv6BC4Zf0JEYlx4AWHngGT3i7AoB0bi7Ij/rk5MfI6xh17NDaVwNPeLsCXFzIAWQQsjsfBIC3ZwAbIpVK08rKKxaYOxXckwHYEJVKhYWs2scCyOfzFAyG+PEeH3+jarVKtVpNKaCB1vaBJ7xdAcrlMkUiy1w4P/+cVldf09raG6WABlrbB57wlgGkxT7v8PALBQKzrr/5hwa84Cn2j2JDMtSSWZZFu7tJXgteAh7wgqdjSyZrSnGHp6c/WdMZjycoHn+vGAmmhQe8pE2pW1sO2na7PVY4NbqObfnEX0z+iVezib+cTur1/A/b86ZYOAMrSQAAAABJRU5ErkJggg=='

/**
 * Creates and manages the system tray icon and menu.
 */
export class TrayManager {
  private tray: Tray | null = null
  private mainWindow: BrowserWindow | null = null
  private onPauseAll: () => void
  private onResumeAll: () => void

  constructor(
    onPauseAll: () => void,
    onResumeAll: () => void
  ) {
    this.onPauseAll = onPauseAll
    this.onResumeAll = onResumeAll
  }

  /** Initialize the tray with the main window reference */
  init(mainWindow: BrowserWindow): void {
    this.mainWindow = mainWindow

    const icon = nativeImage.createFromDataURL(TRAY_ICON_DATA_URL)
    this.tray = new Tray(icon.resize({ width: 16, height: 16 }))
    this.tray.setToolTip('PitaXDM - Download Manager')

    this.updateContextMenu()

    this.tray.on('click', () => {
      this.toggleWindow()
    })
  }

  /** Update the context menu */
  private updateContextMenu(): void {
    if (!this.tray) return

    const menu = Menu.buildFromTemplate([
      {
        label: 'Show PitaXDM',
        click: () => this.showWindow(),
      },
      { type: 'separator' },
      {
        label: 'Pause All Downloads',
        click: () => this.onPauseAll(),
      },
      {
        label: 'Resume All Downloads',
        click: () => this.onResumeAll(),
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          app.quit()
        },
      },
    ])

    this.tray.setContextMenu(menu)
  }

  /** Show the main window */
  private showWindow(): void {
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.show()
      this.mainWindow.focus()
    }
  }

  /** Toggle window visibility */
  private toggleWindow(): void {
    if (!this.mainWindow || this.mainWindow.isDestroyed()) return

    if (this.mainWindow.isVisible() && this.mainWindow.isFocused()) {
      this.mainWindow.hide()
    } else {
      this.mainWindow.show()
      this.mainWindow.focus()
    }
  }

  /** Destroy the tray */
  destroy(): void {
    if (this.tray) {
      this.tray.destroy()
      this.tray = null
    }
  }
}
