import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

/** A new account isn't ready until it has a name and mobile number (asked right after the email code). */
export const needsDetails = (user) => !!user && (!user.fullName || !user.mobile)
