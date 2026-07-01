/**
 * Layer 5 – Security Audit
 * Uses:
 *  - Mozilla Observatory API (FREE, no key)
 *  - SSL check via axios HEAD request + certificate inspection
 */
import axios from 'axios';
import https from 'https';
import { URL } from 'url';

export const runSecurityAudit = async (url) => {
  const result = {
    securityGrade:   null,
    sslValid:        false,
    sslExpiresAt:    null,
    missingHeaders:  [],
    xssVulnerable:   false,
    openDirectories: false,
    securityIssues:  []
  };

  // 1. SSL check
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol === 'https:') {
      await new Promise((resolve, reject) => {
        const req = https.request(
          { hostname: parsedUrl.hostname, port: 443, method: 'HEAD', path: '/' },
          (res) => {
            const cert = res.socket.getPeerCertificate();
            if (cert && cert.valid_to) {
              result.sslValid     = true;
              result.sslExpiresAt = new Date(cert.valid_to);
              const daysLeft = Math.floor((result.sslExpiresAt - new Date()) / 86400000);
              if (daysLeft < 30) result.securityIssues.push(`⚠️ SSL expires in ${daysLeft} days`);
            }
            resolve();
          }
        );
        req.on('error', reject);
        req.end();
      });
    } else {
      result.securityIssues.push('Site is not using HTTPS');
    }
  } catch (err) {
    result.securityIssues.push(`SSL check failed: ${err.message}`);
  }

  // 2. Mozilla Observatory (passive scan)
  try {
    const hostname = new URL(url).hostname;

    // Trigger scan
    await axios.post(
      `https://http-observatory.security.mozilla.org/api/v1/analyze?host=${hostname}`,
      null, { timeout: 10000 }
    );

    // Poll for result (max 20s)
    let scan = null;
    for (let i = 0; i < 4; i++) {
      await _sleep(5000);
      const { data } = await axios.get(
        `https://http-observatory.security.mozilla.org/api/v1/analyze?host=${hostname}`,
        { timeout: 10000 }
      );
      if (data.state === 'FINISHED') { scan = data; break; }
    }

    if (scan) {
      result.securityGrade = scan.grade;
      if (['D', 'E', 'F'].includes(scan.grade)) {
        result.securityIssues.push(`Poor security grade: ${scan.grade}`);
      }
    }
  } catch (err) {
    result.securityIssues.push(`Observatory scan error: ${err.message}`);
  }

  // 3. Response header check
  try {
    const { headers } = await axios.get(url, {
      timeout: 10000,
      validateStatus: () => true,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AuditBot/1.0)' }
    });

    const required = [
      'content-security-policy',
      'x-frame-options',
      'x-content-type-options',
      'strict-transport-security',
      'referrer-policy'
    ];

    required.forEach(h => {
      if (!headers[h]) {
        result.missingHeaders.push(h);
        result.securityIssues.push(`Missing header: ${h}`);
      }
    });

    // Basic XSS indicator
    const csp = headers['content-security-policy'] || '';
    if (!csp || csp.includes("'unsafe-inline'")) {
      result.xssVulnerable = true;
      result.securityIssues.push('Potential XSS risk: unsafe-inline in CSP or no CSP');
    }

  } catch (err) {
    result.securityIssues.push(`Header check failed: ${err.message}`);
  }

  return result;
};

const _sleep = (ms) => { return new Promise(r => setTimeout(r, ms)); };
