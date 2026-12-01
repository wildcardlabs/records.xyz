import { type Hex, pad } from "viem"

/**
 * records.xyz's referrer on every registration and renewal it sends: this address, left-padded
 * to 32 bytes (the registrar and the renewers take a bytes32 referrer).
 */
export const REFERRER_ADDRESS = "0xbc9C9a6FD4dB085a653A6BB72C5c4088621c5308"
export const REFERRER: Hex = pad(REFERRER_ADDRESS, { size: 32 })
