import * as React from "react"

type Shell = { openSearch: () => void; openWallet: () => void }
const Ctx = React.createContext<Shell>({ openSearch: () => {}, openWallet: () => {} })

export const ShellProvider = Ctx.Provider
/** Open the global search or wallet sheets from anywhere. */
export const useShell = () => React.useContext(Ctx)
