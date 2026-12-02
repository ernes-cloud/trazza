/**
 * ArrayBuffer → text for bank CSV / statement files.
 * UTF-8 BOM, UTF-16 LE BOM, strict UTF-8, then windows-1252 fallback.
 */

function throwDecode(code, message) {
  const err = new Error(message || code);
  err.name = 'BankImportDecodeError';
  err.code = code;
  throw err;
}

function looksBinary(bytes) {
  if (bytes.length >= 4) {
    const b0 = bytes[0];
    const b1 = bytes[1];
    const b2 = bytes[2];
    const b3 = bytes[3];
    if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4E && b3 === 0x47) return true;
    if (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46) return true;
    if (b0 === 0x50 && b1 === 0x4B && (b2 === 0x03 || b2 === 0x05) && (b3 === 0x04 || b3 === 0x06)) return true;
  }
  const sample = Math.min(bytes.length, 4096);
  for (let i = 0; i < sample; i += 1) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

export function decodeBankFile(buffer) {
  const bytes = new Uint8Array(buffer);

  if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
    throwDecode('unsupported_encoding', 'UTF-16 BE is not supported');
  }

  if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }

  if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }

  if (looksBinary(bytes)) {
    throwDecode('binary_file', 'File looks binary, not a text CSV');
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
