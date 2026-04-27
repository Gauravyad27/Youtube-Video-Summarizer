import { useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"

export default function Navbar({ onProfileClick }) {
    const { logout } = useAuth()
    const navigate = useNavigate()

    return (
        <nav className="w-full bg-emerald-600 px-8 py-4 flex justify-between items-center shadow-md">
        <h1 className="text-xl font-bold text-white">
            🎬 YouTube Video Summariser
        </h1>

        <div className="flex items-center gap-4">
            <button
            onClick={onProfileClick}
            className="w-9 h-9 rounded-full bg-white text-emerald-600
                        flex items-center justify-center"
            >
            👤
            </button>

            <button
            onClick={() => {
                logout()
                navigate("/")
            }}
            className="bg-rose-500 hover:bg-rose-600
                        text-white px-4 py-2 rounded-lg"
            >
            Logout
            </button>
        </div>
        </nav>
    )
}
