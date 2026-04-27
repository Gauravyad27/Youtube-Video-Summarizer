import { useState } from "react"
import Navbar from "../components/Navbar"
import PdfButton from "../components/PdfButton"
import ProfileMenu from "../components/ProfileMenu"
import SummaryBox from "../components/SummaryBox"
import VideoInput from "../components/VideoInput"
import { summarizeVideo } from "../services/summaryservice"
import { saveSummaryToHistory } from "../utils/historystorage"

export default function Dashboard() {
    const [videoUrl, setVideoUrl] = useState("")
    const [summaryMode, setSummaryMode] = useState("detailed")
    const [summary, setSummary] = useState("")
    const [title, setTitle] = useState("")
    const [keyMoments, setKeyMoments] = useState([])
    const [transcriptSource, setTranscriptSource] = useState("")
    const [loading, setLoading] = useState(false)
    const [isProfileOpen, setIsProfileOpen] = useState(false)
    const [error, setError] = useState("")

    const handleSummarise = async () => {
        if (!videoUrl) return

        setLoading(true)
        setError("")

        try {
        const result = await summarizeVideo({
            url: videoUrl,
            mode: summaryMode,
        })

        setSummary(result.summary)
        setTitle(result.title || "")
        setKeyMoments(result.keyMoments || [])
        setTranscriptSource(result.transcriptSource || "")
        saveSummaryToHistory(videoUrl, result.summary)
        } catch (err) {
        setSummary("")
        setTitle("")
        setKeyMoments([])
        setTranscriptSource("")
        setError(err.message)
        } finally {
        setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-stone-100">
        <Navbar onProfileClick={() => setIsProfileOpen(true)} />

        <ProfileMenu
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
            onSelectSummary={setSummary}
        />

        <div className="px-8 pt-8 pb-4">
            <h2 className="text-3xl font-bold text-stone-800">
            Summarise YouTube Videos
            </h2>
        </div>

        <div className="px-8 pb-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
            <VideoInput
            videoUrl={videoUrl}
            setVideoUrl={setVideoUrl}
            summaryMode={summaryMode}
            setSummaryMode={setSummaryMode}
            onSummarise={handleSummarise}
            loading={loading}
            error={error}
            />

            <div className="flex flex-col">
            <SummaryBox
            title={title}
            summary={summary}
            keyMoments={keyMoments}
            transcriptSource={transcriptSource}
            loading={loading}
            />
            <PdfButton summary={summary} />
            </div>
        </div>
        </div>
    )
}
