import { format } from 'date-fns'
import { jsPDF } from 'jspdf'
import { autoTable } from 'jspdf-autotable'
import { formatDate, formatDateTime, statusLabel } from '@/lib/format'
import type { Report } from '@/types'

function fileSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function downloadTaskReport(report: Report, title: string) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const range =
    report.range.from || report.range.to
      ? `${report.range.from ? formatDate(report.range.from) : 'Beginning'} – ${report.range.to ? formatDate(report.range.to) : 'Today'}`
      : 'All dates'

  doc.setFillColor(37, 99, 235)
  doc.rect(0, 0, pageWidth, 28, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('OfficeTrack', 14, 12)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(report.organizationName, 14, 19)
  doc.text('Assign. Track. Complete.', pageWidth - 14, 12, { align: 'right' })

  doc.setTextColor(15, 23, 42)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(title, 14, 38)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(100, 116, 139)
  doc.text(`Generated ${formatDateTime(report.generatedAt)}  ·  Range: ${range}  ·  ${report.total} record${report.total === 1 ? '' : 's'}`, 14, 44)

  const summary = report.summary
  doc.setTextColor(15, 23, 42)
  doc.text(
    `Completed ${summary.completed}   Pending ${summary.pending}   In progress ${summary.inProgress}   In review ${summary.inReview}   Overdue ${summary.overdue}`,
    14,
    50,
  )

  autoTable(doc, {
    startY: 55,
    head: [['Sr. No.', 'Date', 'Issue', 'Assignee', 'Action', 'Target Date', 'Status', 'Remark']],
    body: report.tasks.map((task) => [
      String(task.serialNumber),
      formatDate(task.date),
      task.issue,
      task.assignee?.name ?? '—',
      task.action,
      formatDate(task.targetDate),
      task.isOverdue ? `${statusLabel(task.status)} (Overdue)` : statusLabel(task.status),
      task.reportRemark || '—',
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 2,
      overflow: 'linebreak',
      valign: 'top',
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: 255,
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 16 },
      1: { cellWidth: 24 },
      2: { cellWidth: 42 },
      3: { cellWidth: 32 },
      4: { cellWidth: 52 },
      5: { cellWidth: 24 },
      6: { cellWidth: 28 },
      7: { cellWidth: 48 },
    },
    margin: { left: 14, right: 14, bottom: 16 },
  })

  if (report.truncated) {
    const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 60
    doc.setFontSize(8)
    doc.setTextColor(180, 83, 9)
    doc.text('This export includes the first 2,000 matching records.', 14, Math.min(finalY + 8, 200))
  }

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFontSize(8)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Page ${page} of ${pages}`,
      pageWidth - 14,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'right' },
    )
    doc.text('OfficeTrack', 14, doc.internal.pageSize.getHeight() - 8)
  }

  const stamp = format(new Date(), 'yyyy-MM-dd')
  doc.save(`officetrack-${fileSlug(title)}-${stamp}.pdf`)
}
