import { createContext, useContext, useEffect, useState } from "react"
import { clearAuth, getStoredAuth, saveAuth } from "../services/authservice"

const AuthContext = createContext()

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [isAuthenticated, setIsAuthenticated] = useState(false)

    // Load auth state from localStorage on refresh
    useEffect(() => {
        const { user: storedUser, token: storedToken } = getStoredAuth()

        if (storedUser && storedToken) {
        setUser(storedUser)
        setIsAuthenticated(true)
        }
    }, [])

    const login = (userData, token) => {
        saveAuth(userData, token)
        setUser(userData)
        setIsAuthenticated(true)
    }

    const logout = () => {
        clearAuth()
        setUser(null)
        setIsAuthenticated(false)
    }

    return (
        <AuthContext.Provider
        value={{
            user,
            isAuthenticated,
            login,
            logout,
        }}
        >
        {children}
        </AuthContext.Provider>
    )
    }

    export function useAuth() {
        return useContext(AuthContext)
}
