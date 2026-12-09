// Test nati dalla quinta segnalazione dell'utente (2026-12-09): scrollbar di Info → Configurazione, spinner del player.
import { test, expect, BASE, settle } from './fixtures.mjs'
import { resolve } from '../src/byloth/tokens.js'
import { CURRENT } from './fixtures.mjs'

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})` }
const GREEN = 'rgb(49, 194, 124)' // #31c27c del pacchetto del player

test('Info → Configurazione: la tabella (e la sua scrollbar) arriva al bordo destro come a quello sinistro', async ({ page }) => {
  await page.goto(`${BASE}/#/album`)
  await settle(page)
  await page.locator('header button[aria-haspopup]').last().click()
  await page.getByRole('menuitem', { name: 'Info' }).click()
  await page.getByRole('tab', { name: /Configurazione/ }).click()
  const box = page.locator('.MuiDialog-paper div:has(> .MuiButton-outlined) > .MuiTableContainer-root')
  await expect(box).toBeVisible()
  await page.waitForTimeout(400) // il dialog si allarga con una transizione
  const g = await box.evaluate((el) => {
    const panel = el.parentElement.parentElement.getBoundingClientRect() // riquadro che contiene i tab
    const r = el.getBoundingClientRect()
    return { left: r.left - panel.left, right: panel.right - r.right, scrolls: el.scrollHeight > el.clientHeight }
  })
  expect(g.scrolls).toBe(true)
  expect(Math.abs(g.left - g.right), JSON.stringify(g)).toBeLessThanOrEqual(1)
})

test('in caricamento il Play resta un cerchio d\'accento con lo spinner nel colore del tema (niente verde)', async ({ page, ids }, info) => {
  test.skip(info.project.name === 'mobile', 'player desktop')
  // Come nella segnalazione: si salta un brano e la nuova sorgente non è ancora pronta → spinner al posto del Play.
  // Per tenerlo visibile si ritarda l'assegnazione della sorgente all'<audio> (React usa setAttribute).
  await page.addInitScript(() => {
    const sa = Element.prototype.setAttribute
    Element.prototype.setAttribute = function (k, v) {
      if (this instanceof HTMLMediaElement && k === 'src') { setTimeout(() => sa.call(this, k, v), 6000); return }
      return sa.call(this, k, v)
    }
  })
  await page.goto(`${BASE}/#/album/${ids.album}/show`)
  await page.reload() // la fixture ha già caricato la pagina: serve un documento nuovo per lo script iniettato
  await settle(page)
  await page.locator('button[aria-label="Riproduci"]').first().click()
  await page.waitForTimeout(1500)
  await page.locator('.music-player-panel .next-audio').click()
  const li = page.locator('.music-player-panel .loading-icon')
  await expect(li).toBeVisible({ timeout: 10000 })
  const s = await li.evaluate((e) => {
    const c = getComputedStyle(e), svg = getComputedStyle(e.querySelector('svg')), spin = e.querySelector('.loading')
    const a = e.getBoundingClientRect(), b = spin.getBoundingClientRect()
    return {
      w: a.width, h: a.height, radius: c.borderTopLeftRadius, bg: c.backgroundColor, color: svg.color,
      anim: getComputedStyle(spin).animationName, origin: getComputedStyle(spin).transformOrigin,
      // lo spinner gira sul proprio centro, che coincide col centro del cerchio
      dx: Math.abs((a.left + a.width / 2) - (b.left + b.width / 2)), dy: Math.abs((a.top + a.height / 2) - (b.top + b.height / 2)),
    }
  })
  expect(s.w).toBe(40); expect(s.h).toBe(40); expect(s.radius).toBe('50%')
  expect(s.bg).toBe(rgb(resolve('accent', CURRENT)))
  expect(s.color).toBe(rgb(resolve('on-accent', CURRENT)))
  expect(s.color).not.toBe(GREEN)
  expect(s.anim).toBe('audioLoading')
  expect(s.dx).toBeLessThanOrEqual(1.5); expect(s.dy).toBeLessThanOrEqual(1.5)
  await li.hover()
  expect(await li.evaluate((e) => getComputedStyle(e.querySelector('svg')).color)).not.toBe(GREEN)
  await page.locator('.music-player-panel .player-content').screenshot({ path: `shots/tmp/spinner-${CURRENT.name.replace(/ /g, '')}.png` })
})

test('nessun elemento visibile del player usa il verde del pacchetto (desktop, coda aperta)', async ({ page, ids }, info) => {
  test.skip(info.project.name === 'mobile', 'player desktop')
  await page.goto(`${BASE}/#/album/${ids.album}/show`)
  await settle(page)
  await page.locator('button[aria-label="Riproduci"]').first().click()
  await expect(page.locator('.music-player-panel .play-btn')).toBeVisible({ timeout: 15000 })
  await page.locator('.music-player-panel .audio-lists-btn').click()
  await page.waitForTimeout(600)
  const green = await page.evaluate((G) => [...document.querySelectorAll('.react-jinke-music-player-main *')]
    .filter((e) => e.getClientRects().length && [getComputedStyle(e).color, getComputedStyle(e).backgroundColor].includes(G))
    .map((e) => e.tagName + '.' + e.getAttribute('class')), GREEN)
  expect(green).toEqual([])
})
