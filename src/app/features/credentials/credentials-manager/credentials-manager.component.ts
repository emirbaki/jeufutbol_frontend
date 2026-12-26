import { Component, OnInit, signal, computed, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CredentialsService } from '../../../services/credentials.service';
import { ToastService } from '../../../core/services/toast.service';
import { WorkspaceService } from '../../../services/workspace.service';
import { WorkspaceContextService } from '../../../core/services/workspace-context.service';
import { Workspace } from '../../../models/workspace.model';

interface Credential {
  id: string;
  name: string;
  platform: string;
  accountName: string;
  accountImage?: string;
  isActive: boolean;
  tokenExpiresAt?: Date;
  /** Set when the backend cannot refresh the token. */
  reauthRequiredAt?: Date | null;
  workspaceId?: string | null;
  createdAt: Date;
}

interface WorkspaceGroup {
  workspace: Workspace;
  credentials: Credential[];
}

@Component({
  selector: 'app-credential-manager',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="space-y-8">

      <!-- Add New Credential -->
      <div class="bg-white dark:bg-neutral-900 rounded-2xl shadow-sm border border-gray-200 dark:border-neutral-800 p-8">
        <h3 class="text-xl font-bold mb-6 text-gray-900 dark:text-white">Connect New Account</h3>

        @if (workspaceContext.active(); as ws) {
          <p class="mb-6 text-sm text-gray-500 dark:text-gray-400">
            New accounts go to the workspace <span class="font-semibold text-gray-900 dark:text-white">{{ ws.name }}</span>.
          </p>
        }

        <div class="flex flex-wrap gap-4">
          @for(platform of availablePlatforms; track platform){
            <button
              (click)="connectPlatform(platform)"
              [disabled]="connecting"
              class="group flex-1 min-w-[120px] max-w-[200px] relative p-4 border border-gray-200 dark:border-neutral-700 rounded-xl hover:border-amber-500 dark:hover:border-amber-500 transition-all duration-200 disabled:opacity-50 bg-gray-50 dark:bg-neutral-800/50 hover:bg-white dark:hover:bg-neutral-800 hover:shadow-md"
            >
              <div class="flex flex-col items-center gap-3">
                <div class="w-12 h-12 rounded-full bg-white dark:bg-neutral-700 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform duration-200">
                  <img [src]="platform.icon" [alt]="platform.name" class="w-8 h-8 object-contain">
                </div>
                <span class="text-sm font-medium text-gray-700 dark:text-gray-200 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">{{ platform.name }}</span>
              </div>
            </button>
          }
        </div>
      </div>

      <!-- Connected Credentials List -->
      <div class="space-y-4">
        @if (credentials().length === 0) {
          <div class="bg-white dark:bg-neutral-900 rounded-2xl shadow-sm border border-gray-200 dark:border-neutral-800 p-12 text-center">
            <div class="text-6xl mb-4 opacity-50">🔗</div>
            <h3 class="text-xl font-semibold mb-2 text-gray-900 dark:text-white">No Connected Accounts</h3>
            <p class="text-gray-500 dark:text-gray-400">Connect your social media accounts to start posting.</p>
          </div>
        }

        @for (group of groups(); track group.workspace.id) {
          @if (group.credentials.length > 0) {
          <h3 class="text-lg font-bold text-gray-900 dark:text-white pt-2">{{ group.workspace.name }}</h3>
        @for(credential of group.credentials; track credential.id){
          <div class="bg-white dark:bg-neutral-900 rounded-2xl shadow-sm border border-gray-200 dark:border-neutral-800 p-6 transition-all hover:border-amber-200 dark:hover:border-amber-900/50">
            <div class="flex items-center justify-between flex-wrap gap-4">
              <div class="flex items-center gap-4">
                <div class="relative">
                  @if(credential.accountImage){
                    <img
                      [src]="credential.accountImage"
                      [alt]="credential.accountName"
                      class="w-14 h-14 rounded-full border-2 border-white dark:border-neutral-800 shadow-sm">
                  }
                  <div
                    class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white dark:border-neutral-900"
                    [class]="credential.reauthRequiredAt ? 'bg-red-500' : 'bg-green-500'"
                    [title]="credential.reauthRequiredAt ? 'Reconnect needed' : 'Active'"></div>
                </div>
                <div>
                  <h4 class="font-bold text-lg text-gray-900 dark:text-white">{{ credential.name }}</h4>
                  <p class="text-sm text-gray-500 dark:text-gray-400 font-medium">@{{ credential.accountName }}</p>
                  <div class="flex flex-wrap gap-2 mt-2">
                    <span class="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-neutral-800 text-xs font-medium text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-neutral-700 uppercase tracking-wide">{{ credential.platform }}</span>
                    @if(credential.reauthRequiredAt){
                      <span class="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-900/20 text-xs font-medium text-red-700 dark:text-red-400 border border-red-100 dark:border-red-900/30">
                        Reconnect needed
                      </span>
                    }
                  </div>
                </div>
              </div>
              
              <div class="flex items-center gap-3 flex-wrap">
                @if (workspaces().length > 1) {
                  <select
                    [attr.aria-label]="'Move ' + credential.name + ' to workspace'"
                    [ngModel]="group.workspace.id"
                    (ngModelChange)="moveCredential(credential, $event)"
                    class="px-3 py-2 text-sm bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl text-gray-700 dark:text-gray-200">
                    @for (workspace of workspaces(); track workspace.id) {
                      <option [value]="workspace.id">{{ workspace.id === group.workspace.id ? 'Move to...' : workspace.name }}</option>
                    }
                  </select>
                }
                <button
                  (click)="refreshCredential(credential)"
                  [disabled]="isRefreshing(credential.id)"
                  class="px-4 py-2 text-sm font-medium bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-700 dark:text-amber-300 rounded-xl transition-colors border border-amber-200 dark:border-amber-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Manually refresh OAuth token">
                  @if(isRefreshing(credential.id)) {
                    <span class="flex items-center gap-1">⏳ Refreshing...</span>
                  } @else {
                    🔄 Refresh Token
                  }
                </button>
                <button
                  (click)="testConnection(credential)"
                  class="px-4 py-2 text-sm font-medium bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 text-gray-700 dark:text-gray-200 rounded-xl transition-colors border border-gray-200 dark:border-neutral-700">
                  Test Connection
                </button>
                <button
                  (click)="deleteCredential(credential)"
                  class="px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors border border-transparent hover:border-red-100 dark:hover:border-red-900/30">
                  Disconnect
                </button>
              </div>
            </div>

            <!-- The backend refreshes healthy tokens, so only a broken account needs the user. -->
            @if(credential.reauthRequiredAt){
              <div role="alert" class="mt-4 p-4 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded-xl flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h5 class="text-sm font-bold text-red-800 dark:text-red-200">Reconnect needed</h5>
                  <p class="text-sm text-red-700 dark:text-red-300 mt-0.5">Posts to this account fail until you connect it again. Sign in with the same account.</p>
                </div>
                <button
                  (click)="reconnect(credential)"
                  [disabled]="connecting"
                  class="px-4 py-2 text-sm font-medium bg-red-600 hover:bg-red-700 text-white rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  Reconnect
                </button>
              </div>
            }
          </div>
        }
          }
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CredentialManagerComponent implements OnInit {
  private toast = inject(ToastService);
  private workspaceService = inject(WorkspaceService);
  credentials = signal<Credential[]>([]);
  workspaceContext = inject(WorkspaceContextService);
  workspaces = computed(() => this.workspaceContext.workspaces());

  /** The accounts of the active workspace. The X-Workspace-Id header filters them on the server. */
  groups = computed<WorkspaceGroup[]>(() => {
    const active = this.workspaceContext.active();
    const workspace: Workspace = active ?? { id: 'all', name: 'Accounts', slug: 'all', isDefault: true };
    return [{ workspace, credentials: this.credentials() }];
  });
  connecting = false;
  refreshingIds = signal<Set<string>>(new Set());

  availablePlatforms = [
    { name: 'Twitter/X', value: 'x', icon: 'assets/icons/Twitter.png' },
    { name: 'Instagram', value: 'instagram', icon: 'assets/icons/Instagram.png' },
    { name: 'Facebook', value: 'facebook', icon: 'assets/icons/facebook.png' },
    { name: 'TikTok', value: 'tiktok', icon: 'assets/icons/tiktok.png' },
    { name: 'YouTube', value: 'youtube', icon: 'assets/icons/youtube_v2.png' },
  ];

  constructor(private credentialsService: CredentialsService) { }

  async ngOnInit() {
    await this.loadCredentials();

    // Listen to OAuth completion via BroadcastChannel
    const channel = new BroadcastChannel('oauth_channel');
    channel.onmessage = async (event) => {
      if (event.data?.type === 'OAUTH_SUCCESS') {
        console.log('CredentialManagerComponent: OAuth success detected, refreshing credentials...');
        await this.loadCredentials();
      }
    };
  }

  async loadCredentials() {
    console.log('CredentialManagerComponent: Loading credentials...');
    let credentials = await this.credentialsService.getCredentials();
    console.log('CredentialManagerComponent: Loaded credentials:', credentials);
    this.credentials.set(credentials);
  }

  async moveCredential(credential: Credential, workspaceId: string) {
    const current = this.workspaceContext.active()?.id;
    if (!workspaceId || workspaceId === current) return;
    try {
      await this.workspaceService.moveCredential(credential.id, workspaceId);
      const target = this.workspaces().find((w) => w.id === workspaceId);
      this.toast.success(`${credential.name} moved to ${target?.name ?? 'the workspace'}.`);
    } catch (error) {
      this.toast.error(WorkspaceService.errorMessage(error, 'Could not move the account.'));
    }
    await this.loadCredentials();
  }

  async connectPlatform(platform: any, workspaceId = this.workspaceContext.active()?.id) {
    this.connecting = true;
    try {
      await this.credentialsService.connectPlatform(
        platform.value,
        platform.name,
        workspaceId,
      );
      console.log('CredentialManagerComponent: connectPlatform completed');
    } catch (error: any) {
      console.error('Connection error:', error);
      this.toast.error(error?.message || 'Failed to connect account');
    } finally {
      this.connecting = false;
    }
  }

  async testConnection(credential: Credential) {
    const isValid = await this.credentialsService.testCredential(credential.id);
    if (isValid) {
      this.toast.success('Connection is valid ✅');
    } else {
      this.toast.error('Connection failed ❌');
    }
  }

  async deleteCredential(credential: Credential) {
    if (!confirm(`Remove ${credential.name}?`)) return;

    try {
      await this.credentialsService.deleteCredential(credential.id);
    } catch (error: any) {
      this.toast.error(error?.error?.message || 'Could not remove the account.');
    }
    await this.loadCredentials();
  }

  /** The backend updates the current row when the same account connects again. */
  async reconnect(credential: Credential) {
    const platform = this.availablePlatforms.find((p) => p.value === credential.platform);
    if (platform) await this.connectPlatform(platform, credential.workspaceId ?? undefined);
  }

  /**
   * Check if a credential is currently being refreshed
   */
  isRefreshing(credentialId: string): boolean {
    return this.refreshingIds().has(credentialId);
  }

  /**
   * Manually refresh OAuth token for a credential
   */
  async refreshCredential(credential: Credential) {
    if (this.isRefreshing(credential.id)) return;

    const current = new Set(this.refreshingIds());
    current.add(credential.id);
    this.refreshingIds.set(current);

    try {
      await this.credentialsService.refreshCredential(credential.id);
      await this.loadCredentials();
      this.toast.success('Token refreshed successfully!');
    } catch (error: any) {
      console.error('Error refreshing token:', error);
      this.toast.error(`Failed to refresh token: ${error?.error?.message || error.message || 'Unknown error'}`);
    } finally {
      const updated = new Set(this.refreshingIds());
      updated.delete(credential.id);
      this.refreshingIds.set(updated);
    }
  }
}