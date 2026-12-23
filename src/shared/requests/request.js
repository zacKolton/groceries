import { GroceryError } from '../utils/errors.js';

const nextRequests = new Map();

async function waitForRequest(url, interval) {
  const origin = new URL(url).origin;
  const now = Date.now();
  const scheduled = Math.max(now, nextRequests.get(origin) ?? 0);
  nextRequests.set(origin, scheduled + interval);
  if (scheduled > now) {
    await new Promise((resolve) => setTimeout(resolve, scheduled - now));
  }
}

function getDelay(value, attempt) {
  if (value) {
    const seconds = Number(value);
    if (Number.isFinite(seconds)) {
      return Math.max(0, seconds * 1000);
    }
    const date = Date.parse(value);
    if (Number.isFinite(date)) {
      return Math.max(0, date - Date.now());
    }
  }
  return 500 * (attempt + 1);
}

async function requestWithParser({ url, method = 'GET', headers = {}, body, timeout = 20000, retries = 2, minInterval = 200, retailer, operation, parseResponse, invalidResponseMessage }) {
  const context = { retailer, operation };
  for (let attempt = 0; attempt <= retries; attempt++) {
    let response;
    try {
      await waitForRequest(url, minInterval);
      response = await fetch(url, {
        method,
        headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      const timeoutError = error.name === 'TimeoutError' || error.name === 'AbortError';
      if (attempt === retries) {
        throw new GroceryError(timeoutError ? 'REQUEST_TIMEOUT' : 'HTTP_FAILURE', `${retailer ?? 'Retailer'} ${operation ?? 'request'}: ${timeoutError ? 'request timed out' : 'network request failed'}`, context, error);
      }
      await new Promise((resolve) => setTimeout(resolve, getDelay(null, attempt)));
    }
    if (response) {
      if (response.ok) {
        try {
          return await parseResponse(response);
        } catch (error) {
          throw new GroceryError('UNEXPECTED_RESPONSE', `${retailer ?? 'Retailer'} ${operation ?? 'request'} ${invalidResponseMessage}`, context, error);
        }
      }
      const transient = response.status === 429 || [500, 502, 503, 504].includes(response.status);
      const delay = getDelay(response.headers.get('retry-after'), attempt);
      if (transient && attempt < retries && delay <= 30000) {
        await new Promise((resolve) => setTimeout(resolve, delay));
      } else {
        const code = response.status === 429 ? 'RATE_LIMITED' : 'HTTP_FAILURE';
        throw new GroceryError(code, `${retailer ?? 'Retailer'} ${operation ?? 'request'} returned HTTP ${response.status}`, { ...context, status: response.status });
      }
    }
  }
}

export async function request(options) {
  return requestWithParser({ ...options, parseResponse: (response) => response.json(), invalidResponseMessage: 'returned invalid JSON' });
}

export async function requestText(options) {
  return requestWithParser({ ...options, parseResponse: (response) => response.text(), invalidResponseMessage: 'returned invalid text' });
}
