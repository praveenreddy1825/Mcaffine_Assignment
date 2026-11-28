const config = require('../config/env');


class ShopifyAuthManager {
  constructor() {
    this.accessToken = null;
    this.tokenExpiresAt = 0;
    this.refreshPromise = null;
  }


  async getValidAccessToken() {
    const now = Date.now();
    //renewal window by 5 minutes (300,000 ms)
    const BUFFER_MS = 5 * 60 * 1000;

    if (this.accessToken && this.tokenExpiresAt - now > BUFFER_MS) {
      return this.accessToken;
    }

    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this.renewAccessToken()
      .finally(() => {
        this.refreshPromise = null;
      });

    return this.refreshPromise;
  }

  //Requests new access token from Shopify OAuth endpoint using Client Credentials.
  async renewAccessToken() {
    const { shopDomain, clientId, clientSecret } = config.shopify;

    if (!shopDomain || !clientId || !clientSecret) {
      throw new Error(
        'Cannot authenticate with Shopify: Missing SHOPIFY_SHOP_DOMAIN, SHOPIFY_CLIENT_ID, or SHOPIFY_CLIENT_SECRET.'
      );
    }

    const tokenEndpoint = `https://${shopDomain}/admin/oauth/access_token`;

    try {
      const response = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'client_credentials',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMsg = errorData.error_description || errorData.error || `HTTP ${response.status}`;
        console.error(`[Shopify Auth] Failed to obtain access token: ${errorMsg}`);
        throw new Error(`Shopify Authentication failed: ${errorMsg}`);
      }

      const data = await response.json();

      if (!data.access_token) {
        throw new Error('Shopify token response did not contain access_token');
      }

      this.accessToken = data.access_token;

      // Handle expires_in (seconds) returned by OAuth flow
      const expiresInSec = data.expires_in || 86400; // Default to 24h if omitted
      this.tokenExpiresAt = Date.now() + expiresInSec * 1000;

      // Log success 
      console.log(`[Shopify Auth] Access token acquired successfully (Expires in ${expiresInSec}s)`);

      return this.accessToken;
    } catch (err) {
      throw err;
    }
  }

  //check current token status
  getTokenStatus() {
    const now = Date.now();
    return {
      hasToken: Boolean(this.accessToken),
      isExpired: this.tokenExpiresAt ? now >= this.tokenExpiresAt : true,
      expiresInSeconds: this.tokenExpiresAt ? Math.max(0, Math.round((this.tokenExpiresAt - now) / 1000)) : 0,
    };
  }

  //Clears cached token
  clearToken() {
    this.accessToken = null;
    this.tokenExpiresAt = 0;
  }
}

module.exports = new ShopifyAuthManager();
