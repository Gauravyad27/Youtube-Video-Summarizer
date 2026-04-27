import jsPDF from "jspdf"

export const generatePdf = (summary) => {
    const doc = new jsPDF()

    doc.setFont("Times", "Normal")
    doc.setFontSize(16)
    doc.text("YouTube Video Summary", 20, 20)

    doc.setFontSize(12)
    doc.text(summary, 20, 40, {
        maxWidth: 170,
        lineHeightFactor: 1.6,
    })

    doc.save("video-summary.pdf")
}
