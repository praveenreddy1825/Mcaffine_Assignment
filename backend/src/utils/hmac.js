const crypto = require('crypto');


function verifyShopifyHmac(rawBody, hmacHeader, secret) {
  if (!rawBody || !hmacHeader || !secret) {
    return false;
  }

  try {
    let headerStr = Array.isArray(hmacHeader) ? hmacHeader[0] : String(hmacHeader).trim();
    if (headerStr.includes(',')) {
      headerStr = headerStr.split(',')[0].trim();
    }

    const generatedHash = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('base64');

    const generatedBuffer = Buffer.from(generatedHash, 'utf8');
    const headerBuffer = Buffer.from(headerStr, 'utf8');

    if (generatedBuffer.length !== headerBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(generatedBuffer, headerBuffer);
  } catch (err) {
    return false;
  }
}

module.exports = {
  verifyShopifyHmac,
};
