import { generatePdf } from "../utils/generatepdf"

export default function PdfButton({ summary }) {
    return (
        <button
        onClick={() => generatePdf(summary)}
        disabled={!summary}
        className={`mt-6 w-full py-3 rounded-lg font-semibold transition
            ${
            summary
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "bg-stone-300 text-stone-500 cursor-not-allowed"
            }`}
        >
        Generate PDF
        </button>
    )
}
