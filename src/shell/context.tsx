import * as React from "react"

type Shell = { openSearch: () => void; openWallet: () => void; openSettings: () => void }
const Ctx = React.createContext<Shell>({ openSearch: () => {}, openWallet: () => {}, openSettings: () => {} })

export const ShellProvider = Ctx.Provider
/** Open the global search, wallet or settings sheets from anywhere. */
export const useShell = () => React.useContext(Ctx)
