import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { loginUser } from "../services/authservice"

export default function Login() {
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [error, setError] = useState("")

    const { login } = useAuth()
    const navigate = useNavigate()

    const handleLogin = () => {
        try {
        const { user, token } = loginUser({ email, password })
        setError("")
        login(user, token)
        navigate("/dashboard")
        } catch (err) {
        setError(err.message)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-stone-100 px-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-8">
            
            <h2 className="text-3xl font-bold text-center text-stone-800 mb-2">
            Welcome Back
            </h2>
            <p className="text-center text-stone-500 mb-6">
            Login to continue
            </p>

            {error && (
            <p className="text-rose-500 text-sm mb-4 text-center">
                {error}
            </p>
            )}

            <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full mb-4 px-4 py-3 border border-stone-300 rounded-lg
                        focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full mb-6 px-4 py-3 border border-stone-300 rounded-lg
                        focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />

            <button
            onClick={handleLogin}
            className="w-full bg-emerald-600 hover:bg-emerald-700
                        text-white py-3 rounded-lg font-semibold transition"
            >
            Login
            </button>

            <p className="mt-6 text-center text-sm text-stone-600">
            Don’t have an account?{" "}
            <Link
                to="/signup"
                className="text-emerald-600 font-medium hover:underline"
            >
                Sign up
            </Link>
            </p>
        </div>
        </div>
    )
}
