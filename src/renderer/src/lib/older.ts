// What pdf.js expects and the web engine of macOS 13 and 14.0 to 14.3 doesn't have yet. Without the second one
// pages come out empty, and nothing says why.
const P = Promise as unknown as { withResolvers?: unknown }
P.withResolvers ??= () => {
  const out: Record<string, unknown> = {}
  out.promise = new Promise((resolve, reject) => Object.assign(out, { resolve, reject }))
  return out
}
const B = ArrayBuffer.prototype as unknown as { transferToFixedLength?: unknown }
B.transferToFixedLength ??= function (this: ArrayBuffer, length?: number) {
  return this.slice(0, length)
}

export {}
