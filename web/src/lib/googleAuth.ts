export interface GoogleProfile {
  email: string;
  fullName: string;
  avatarUrl?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

interface GoogleOAuthGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (cfg: {
        client_id: string;
        scope: string;
        callback: (res: { access_token?: string; error?: string }) => void;
      }) => GoogleTokenClient;
    };
  };
}

let scriptPromise: Promise<void> | null = null;

function loadGoogleGsi(): Promise<void> {
  if ((window as unknown as { google?: GoogleOAuthGlobal }).google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Failed to load Google Sign-In script'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/** Triggers Google Identity Services OAuth popup and resolves with the user's profile. */
export async function requestGoogleProfile(clientId: string): Promise<GoogleProfile> {
  await loadGoogleGsi();
  const oauth2 = (window as unknown as { google?: GoogleOAuthGlobal }).google?.accounts?.oauth2;
  if (!oauth2) throw new Error('Google Identity Services unavailable');

  const accessToken = await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (res) => {
        if (res.error || !res.access_token) {
          reject(new Error(res.error || 'Google sign-in cancelled'));
          return;
        }
        resolve(res.access_token);
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });

  const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) throw new Error('Failed to fetch Google profile');
  const info = (await resp.json()) as { email?: string; name?: string; picture?: string };
  if (!info.email) throw new Error('Google account has no email');
  return {
    email: info.email,
    fullName: info.name || info.email.split('@')[0],
    avatarUrl: info.picture,
  };
}
