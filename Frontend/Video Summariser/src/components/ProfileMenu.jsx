import { useEffect, useState } from "react"
import { useAuth } from "../context/AuthContext"
import { getSummaryHistory } from "../utils/historystorage"

export default function ProfileMenu({ isOpen, onClose, onSelectSummary }) {
    const { user } = useAuth()
    const [history, setHistory] = useState([])

    useEffect(() => {
        if (isOpen) {
        setHistory(getSummaryHistory())
        }
    }, [isOpen])

    return (
        <>
        {/* Overlay */}
        {isOpen && (
            <div
            onClick={onClose}
            className="fixed inset-0 bg-black/40 z-40"
            />
        )}

        {/* Right Side Panel */}
        <aside
            className={`fixed top-0 right-0 h-screen w-80 bg-white z-50
            shadow-2xl transition-transform duration-300
            ${isOpen ? "translate-x-0" : "translate-x-full"}`}
        >
            {/* Header */}
            <div className="p-5 border-b flex justify-between items-center bg-emerald-600">
            <h2 className="text-white font-semibold text-lg">
                Profile
            </h2>
            <button onClick={onClose} className="text-white text-2xl">
                ×
            </button>
            </div>

            {/* Profile Info */}
            <div className="p-5 border-b flex flex-col items-center">
            {/* Avatar */}
            <div className="w-20 h-20 rounded-full bg-emerald-100
                            flex items-center justify-center
                            text-2xl font-bold text-emerald-700">
                {user?.name ? user.name[0].toUpperCase() : "U"}
            </div>

            <p className="mt-3 font-semibold text-stone-800">
                {user?.name || "User"}
            </p>

            <p className="text-sm text-stone-500">
                {user?.email || "user@email.com"}
            </p>
            </div>

            {/* History */}
            <div className="p-5 overflow-y-auto h-[calc(100%-260px)]">
            <h3 className="text-sm font-semibold text-stone-600 mb-3">
                Summary History
            </h3>

            {history.length === 0 ? (
                <p className="text-sm text-stone-400">
                No summaries yet.
                </p>
            ) : (
                <ul className="space-y-3">
                {history.map(item => (
                    <li
                    key={item.id}
                    onClick={() => {
                        onSelectSummary(item.summary)
                        onClose()
                    }}
                    className="cursor-pointer p-3 border rounded-lg
                                hover:bg-stone-100 transition"
                    >
                    <p className="text-xs text-stone-500 mb-1">
                        {new Date(item.createdAt).toLocaleString()}
                    </p>
                    <p className="text-sm text-stone-700 line-clamp-3">
                        {item.summary}
                    </p>
                    </li>
                ))}
                </ul>
            )}
            </div>
        </aside>
        </>
    )
}
