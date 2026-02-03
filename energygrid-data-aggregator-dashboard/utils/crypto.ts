
/**
 * Generates MD5 signature for EnergyGrid API
 * Signature = MD5(URL + Token + Timestamp)
 */
export const generateSignature = (url: string, token: string, timestamp: number): string => {
  // @ts-ignore - md5 is loaded via CDN in index.html
  if (typeof window.md5 === 'function') {
    // @ts-ignore
    return window.md5(url + token + timestamp.toString());
  }
  
  // Fallback if MD5 is not yet loaded (should not happen with CDN)
  console.warn("MD5 utility not found. Ensure script is loaded.");
  return "";
};
