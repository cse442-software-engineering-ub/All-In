import { createContext, useContext, useState } from 'react'
import { mockUser, DAILY_BONUS_AMOUNT } from '../data/mockData.js'

const UserContext = createContext(null)

export function UserProvider({ children }) {
  const [user, setUser] = useState(mockUser)
  const [soundOn, setSoundOn] = useState(true)

  // MOCK ONLY: in the real app the PHP server decides whether the bonus can
  // be claimed and returns the new chip balance. The frontend must never be
  // trusted to change chip totals itself.
  function claimDailyBonus() {
    setUser((u) =>
      u.dailyBonusClaimed
        ? u
        : { ...u, chips: u.chips + DAILY_BONUS_AMOUNT, dailyBonusClaimed: true }
    )
  }

  return (
    <UserContext.Provider value={{ user, claimDailyBonus, soundOn, setSoundOn }}>
      {children}
    </UserContext.Provider>
  )
}

export function useUser() {
  return useContext(UserContext)
}
