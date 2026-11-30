/**
 * A fake browser wallet for Playwright checks: answers account and chain requests as `address` on
 * mainnet, records every eth_sendTransaction / signature request (window.__sent) and returns a fake
 * hash or signature, and forwards every other call to a public mainnet RPC so reads are real.
 *
 *   const { installWallet } = require('./scripts/pw-wallet.cjs')
 *   await installWallet(page, '0x1208a26FAa0F4AC65B42098419EB4dAA5e580AC6')
 */
async function installWallet(page, address, { rpc = 'https://ethereum-rpc.publicnode.com' } = {}) {
  await page.addInitScript(({ owner, rpc }) => {
    try { localStorage.setItem('wagmi.recentConnectorId', '"injected"'); localStorage.setItem('wagmi.injected.connected', 'true') } catch {}
    const sent = []
    window.__sent = sent
    const listeners = {}
    let chainId = '0x1'
    const emit = (e, v) => (listeners[e] || []).forEach((f) => f(v))
    window.ethereum = {
      isMetaMask: true,
      on: (e, f) => { (listeners[e] ||= []).push(f) },
      removeListener: () => {},
      request: async ({ method, params }) => {
        switch (method) {
          case 'eth_requestAccounts': case 'eth_accounts': return owner ? [owner] : []
          case 'eth_chainId': return chainId
          case 'net_version': return String(parseInt(chainId, 16))
          case 'wallet_switchEthereumChain': chainId = params[0].chainId; setTimeout(() => emit('chainChanged', chainId), 0); return null
          case 'wallet_requestPermissions': case 'wallet_getPermissions': return [{ parentCapability: 'eth_accounts' }]
          case 'eth_sendTransaction': sent.push({ method, chainId, tx: params[0] }); return '0x' + 'ab'.repeat(32)
          case 'eth_signTypedData_v4': case 'personal_sign': sent.push({ method, params }); return '0x' + '11'.repeat(65)
          case 'eth_getTransactionReceipt': return null
          default: {
            const r = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
            const j = await r.json()
            if (j.error) throw Object.assign(new Error(j.error.message), j.error)
            return j.result
          }
        }
      },
    }
  }, { owner: address, rpc })
}

module.exports = { installWallet }
