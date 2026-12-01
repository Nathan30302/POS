/**
 * Tilsy for business — clean 2-page owner brief.
 * Run: node scripts/generate-business-brief-pdf.mjs
 */
import { jsPDF } from 'jspdf'
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const publicDir = join(root, 'public', 'docs')
const distDir = join(root, 'dist', 'docs')
const fileName = 'Tilsy-for-business.pdf'
const publicPath = join(publicDir, fileName)

mkdirSync(publicDir, { recursive: true })

const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
const pageW = doc.internal.pageSize.getWidth()
const pageH = doc.internal.pageSize.getHeight()
const M = 48
const maxW = pageW - M * 2
const CONTENT_BOTTOM = pageH - 56
let y = M

const C = {
  ink: [11, 24, 48],
  soft: [71, 85, 105],
  muted: [148, 163, 184],
  teal: [42, 140, 130],
  tealDeep: [20, 110, 102],
  navy: [11, 24, 48],
  line: [226, 232, 240],
  wash: [246, 245, 241],
  softBlue: [239, 246, 255],
  card: [255, 255, 255],
  white: [255, 255, 255],
}

function ensure(need) {
  if (y + need > CONTENT_BOTTOM) {
    doc.addPage()
    y = M
  }
}

function sectionTitle(text) {
  ensure(34)
  y += 6
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...C.navy)
  doc.text(text, M, y)
  y += 8
  doc.setDrawColor(...C.teal)
  doc.setLineWidth(2)
  doc.line(M, y, M + 36, y)
  y += 14
}

function para(text, size = 10) {
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(size)
  doc.setTextColor(...C.soft)
  const leading = size + 4
  const lines = doc.splitTextToSize(text, maxW)
  for (const line of lines) {
    ensure(leading)
    doc.text(line, M, y)
    y += leading
  }
  y += 8
}

function featureRow(title, text) {
  const titleW = 128
  const bodyW = maxW - titleW - 10
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  const bodyLines = doc.splitTextToSize(text, bodyW)
  const rowH = Math.max(18, bodyLines.length * 13)
  ensure(rowH + 10)

  doc.setFillColor(...C.wash)
  doc.roundedRect(M, y - 11, maxW, rowH + 8, 6, 6, 'F')

  doc.setTextColor(...C.navy)
  doc.text(title, M + 10, y)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...C.soft)
  let ty = y
  for (const line of bodyLines) {
    doc.text(line, M + titleW, ty)
    ty += 13
  }
  y += rowH + 10
}

function numberedStep(n, title, text) {
  const badge = 18
  const lines = doc.splitTextToSize(text, maxW - badge - 14)
  ensure(lines.length * 13 + 22)

  doc.setFillColor(...C.teal)
  doc.circle(M + badge / 2, y - 2, badge / 2, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...C.white)
  doc.text(String(n), M + badge / 2, y + 1.5, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.navy)
  doc.text(title, M + badge + 10, y)
  y += 14

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...C.soft)
  for (const line of lines) {
    ensure(13)
    doc.text(line, M + badge + 10, y)
    y += 13
  }
  y += 8
}

function dayCard(title, text, x, width) {
  const pad = 12
  const titleLines = 1
  const bodyLines = doc.splitTextToSize(text, width - pad * 2)
  const boxH = 18 + titleLines * 12 + bodyLines.length * 12 + pad * 2

  doc.setFillColor(...C.card)
  doc.setDrawColor(...C.line)
  doc.setLineWidth(0.8)
  doc.roundedRect(x, y, width, boxH, 8, 8, 'FD')
  doc.setFillColor(...C.teal)
  doc.rect(x, y, 4, boxH, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(...C.navy)
  doc.text(title, x + pad + 2, y + pad + 8)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...C.soft)
  let ty = y + pad + 24
  for (const line of bodyLines) {
    doc.text(line, x + pad + 2, ty)
    ty += 12
  }
  return boxH
}

function callout(title, text) {
  const pad = 14
  const bodyLines = doc.splitTextToSize(text, maxW - pad * 2)
  const boxH = 20 + bodyLines.length * 13 + pad * 2
  ensure(boxH + 8)

  doc.setFillColor(...C.softBlue)
  doc.setDrawColor(...C.line)
  doc.roundedRect(M, y - 8, maxW, boxH, 10, 10, 'FD')
  doc.setFillColor(...C.teal)
  doc.rect(M, y - 8, 4, boxH, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.navy)
  doc.text(title, M + pad, y + 8)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(...C.soft)
  let ty = y + 24
  for (const line of bodyLines) {
    doc.text(line, M + pad, ty)
    ty += 13
  }
  y += boxH + 12
}

function drawFooters() {
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.line)
    doc.setLineWidth(0.5)
    doc.line(M, pageH - 38, pageW - M, pageH - 38)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...C.muted)
    doc.text('Tilsy Shop OS  ·  For business owners', M, pageH - 24)
    doc.text(`${i} / ${pages}`, pageW - M, pageH - 24, { align: 'right' })
  }
}

// ── Page 1: Overview ───────────────────────────────────────
doc.setFillColor(...C.navy)
doc.rect(0, 0, pageW, 132, 'F')
doc.setFillColor(...C.teal)
doc.rect(0, 132, pageW, 4, 'F')

doc.setFont('helvetica', 'bold')
doc.setFontSize(11)
doc.setTextColor(167, 221, 213)
doc.text('TILSY', M, 42)

doc.setFont('helvetica', 'bold')
doc.setFontSize(24)
doc.setTextColor(...C.white)
doc.text('Tilsy for business owners', M, 72)

doc.setFont('helvetica', 'normal')
doc.setFontSize(11)
doc.setTextColor(203, 213, 225)
doc.text('A clear overview of the shop operating system.', M, 96)
doc.text('Sell · stock · credit follow-up · owner control', M, 114)

y = 158

sectionTitle('What Tilsy is')
para(
  'Tilsy is a shop operating system. It connects the till, stock, customers, credit, expenses, and owner controls in one workspace — so the counter and the back office stay on the same numbers.',
)
callout(
  'Built for real counters',
  'Fast selling, receipts with your shop name, stock that moves with every sale, and management tools that help you catch issues early.',
)

sectionTitle('Who it is for')
para(
  'Retail shops, pharmacies, grocery stores, and multi-branch businesses that need speed at the counter and visibility after the sale.',
)

sectionTitle('What you get')
featureRow('Sell + stock', 'Sales reduce stock immediately. Deliveries raise it. One live catalogue.')
featureRow('Your receipts', 'Every receipt carries your shop name and contact details.')
featureRow('Staff roles', 'Cashiers sell. Managers get voids, stock, and discounts only when allowed.')
featureRow('Credit queue', 'Record credit sales with due dates and follow up overdue customers in one place.')
featureRow('Owner desk', 'Command shows sales, money leaks, and trust signals before problems grow.')
featureRow('Phone + offline', 'Sell from a phone or tablet. Queued sales sync when the network returns.')

// ── Page 2: Day flow + start ───────────────────────────────
doc.addPage()
y = M

sectionTitle('A normal shop day')
const gap = 12
const cardW = (maxW - gap) / 2
const h1 = dayCard(
  'Morning',
  'Open the shift, confirm the opening float, and make sure the till is ready before the first customer.',
  M,
  cardW,
)
const h2 = dayCard(
  'During the day',
  'Scan or search products, take payment, and let stock drop automatically as each sale completes.',
  M + cardW + gap,
  cardW,
)
y += Math.max(h1, h2) + 12

const h3 = dayCard(
  'When someone owes money',
  'Save the customer, use credit at checkout, set a due date, then follow up from the credit inbox.',
  M,
  cardW,
)
const h4 = dayCard(
  'Before closing',
  'Review Command and overdue credit so you see both cash performance and money still to collect.',
  M + cardW + gap,
  cardW,
)
y += Math.max(h3, h4) + 18

sectionTitle('Getting started')
numberedStep(1, 'Create your shop', 'Sign up and register the business.')
numberedStep(2, 'Get approved', 'A Tilsy admin activates the shop before live selling starts.')
numberedStep(3, 'Set your identity', 'Put the real shop name and contacts on receipts in Settings.')
numberedStep(4, 'Load products', 'Add prices and stock so selling starts from the right numbers.')
numberedStep(5, 'Run and review', 'Open shift, sell, track credit, check Command, then close cleanly.')

y += 4
callout(
  'Need the click-by-click guide?',
  'Open How to use in the app for real screenshots and voice walkthroughs, or download the Owner Guide PDF.',
)

doc.setFont('helvetica', 'bold')
doc.setFontSize(10)
doc.setTextColor(...C.navy)
ensure(28)
doc.text('Tilsy — Shop OS for counters that need to move fast and stay honest.', M, y)

drawFooters()

const buf = Buffer.from(doc.output('arraybuffer'))
writeFileSync(publicPath, buf)
console.log('Wrote', publicPath, `(${buf.length} bytes, ${doc.getNumberOfPages()} pages)`)

if (existsSync(join(root, 'dist'))) {
  mkdirSync(distDir, { recursive: true })
  copyFileSync(publicPath, join(distDir, fileName))
  console.log('Copied to', join(distDir, fileName))
}
