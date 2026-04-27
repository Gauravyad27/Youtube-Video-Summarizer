export default function SummaryBox({
    title,
    summary,
    keyMoments = [],
    transcriptSource,
    loading,
}) {
    return (
        <div className="bg-white rounded-2xl shadow-md p-6 flex-1">
        
        {/* Title */}
        <h3 className="text-xl font-semibold text-stone-800 mb-2">
            Video Summary
        </h3>
        <p className="text-sm text-stone-500 mb-4">
            AI-generated summary of the video content
        </p>

        {title && !loading && (
            <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <p className="font-semibold">{title}</p>
            {transcriptSource && (
                <p className="mt-1 text-emerald-700">
                Source: {transcriptSource}
                </p>
            )}
            </div>
        )}

        {/* Content */}
        <div className="border border-stone-200 rounded-lg p-4 min-h-[220px] text-stone-700 leading-relaxed bg-stone-50">
            {loading ? (
            <p className="text-emerald-600 font-medium">
                Generating summary, please wait...
            </p>
            ) : summary ? (
            summary
            ) : (
            <p className="text-stone-400">
                Your summary will appear here once the video is processed.
            </p>
            )}
        </div>

        {keyMoments.length > 0 && !loading && (
            <div className="mt-6">
            <h4 className="text-lg font-semibold text-stone-800 mb-3">
                Key Moments
            </h4>
            <div className="space-y-3">
                {keyMoments.map((item, index) => (
                <div
                    key={`${item.timestamp}-${index}`}
                    className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3"
                >
                    <p className="text-sm font-semibold text-emerald-700">
                    {item.timestamp}
                    </p>
                    <p className="mt-1 text-sm text-stone-700">{item.text}</p>
                </div>
                ))}
            </div>
            </div>
        )}
        </div>
    )
}
