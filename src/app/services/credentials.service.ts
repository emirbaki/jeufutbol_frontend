import { Injectable, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment as env } from '../../environments/environment.development';

@Injectable({
  providedIn: 'root'
})
export class CredentialsService {

  // private apiUrl = 'https://localhost:3000/credentials';
  private apiUrl = (env as any).api_url + '/credentials';

  constructor(private http: HttpClient, private ngZone: NgZone) { }

  async getCredentials(): Promise<any[]> {
    return firstValueFrom(
      this.http.get<any[]>(this.apiUrl)
    );
  }

  async connectPlatform(platform: string, credentialName: string, workspaceId?: string): Promise<void> {
    // Open the window first. A browser blocks a window that opens after a request.
    const width = 600;
    const height = 700;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    const popup = window.open(
      '',
      'OAuth Authorization',
      `width=${width},height=${height},left=${left},top=${top}`
    );
    if (!popup) {
      throw new Error('The browser blocked the window. Allow pop-ups for this site and try again.');
    }

    try {
      // The backend uses the default workspace when workspaceId is empty.
      const { authUrl } = await firstValueFrom(
        this.http.post<{ authUrl: string; state: string }>(
          `${this.apiUrl}/oauth/authorize-url`,
          { platform, credentialName, workspaceId }
        )
      );
      popup.location.href = authUrl;
    } catch (error) {
      popup.close();
      throw error;
    }

    return new Promise<void>((resolve, reject) => {
      const channel = new BroadcastChannel('oauth_channel');

      channel.onmessage = (event) => {
        if (event.data?.type === 'OAUTH_SUCCESS') {
          channel.close();
          this.ngZone.run(() => resolve());
        } else if (event.data?.type === 'OAUTH_ERROR') {
          channel.close();
          this.ngZone.run(() => reject(new Error(event.data.error)));
        }
      };

      // Check if popup was closed manually
      const checkClosed = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkClosed);
          // If closed without success message, we can consider it a cancellation or just resolve
          // resolving here so the loading state clears
          channel.close();
          this.ngZone.run(() => resolve());
        }
      }, 1000);
    });
  }

  async testCredential(credentialId: string): Promise<boolean> {
    const result = await firstValueFrom(
      this.http.post<{ valid: boolean }>(
        `${this.apiUrl}/${credentialId}/test`,
        {}
      )
    );
    return result.valid;
  }

  async deleteCredential(credentialId: string): Promise<void> {
    await firstValueFrom(
      this.http.delete(`${this.apiUrl}/${credentialId}`)
    );
  }

  async refreshCredential(credentialId: string): Promise<void> {
    await firstValueFrom(
      this.http.post(`${this.apiUrl}/${credentialId}/refresh`, {})
    );
  }
}