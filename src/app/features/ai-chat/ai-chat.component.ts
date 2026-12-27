import { Component, signal, ViewChild, ElementRef, inject, OnInit, OnDestroy, PLATFORM_ID, ChangeDetectionStrategy, ChangeDetectorRef, computed} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { LLMService, LLMCredentials } from '../../services/llm.service';
import { AuthService } from '../../core/auth/auth.service';
import { FormsModule } from '@angular/forms';
import { Apollo, gql } from 'apollo-angular';
import { firstValueFrom, Subscription } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { MarkdownModule } from 'ngx-markdown';
import { ScrollingModule, CdkVirtualScrollViewport } from '@angular/cdk/scrolling';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { matAddRound, matChatRound } from '@ng-icons/material-icons/round';
import { matSend } from '@ng-icons/material-icons/baseline';

const GET_USER_CHAT_SESSIONS = gql`
  query GetUserChatSessions {
    getUserChatSessions {
      id
      title
      updatedAt
    }
  }
`;

const GET_CHAT_SESSION_HISTORY = gql`
  query GetChatSessionHistory($sessionId: String!) {
    getChatSessionHistory(sessionId: $sessionId) {
      id
      role
      content
      createdAt
    }
  }
`;

const CREATE_CHAT_SESSION = gql`
  mutation CreateChatSession($title: String) {
    createChatSession(title: $title) {
      id
      title
      }
  }
`;

const CHAT_WITH_AI = gql`
  mutation ChatWithAI($message: String!, $sessionId: String, $llmProvider: String, $credentialId: Int) {
    chatWithAI(message: $message, sessionId: $sessionId, llmProvider: $llmProvider, credentialId: $credentialId) {
      response
      sessionId
    }
  }
`;

const DELETE_CHAT_SESSION = gql`
  mutation DeleteChatSession($sessionId: String!) {
    deleteChatSession(sessionId: $sessionId)
  }
`;

const START_CHAT_STREAM = gql`
  mutation StartChatStream($message: String!, $sessionId: String, $llmProvider: String, $credentialId: Int) {
    startChatStream(message: $message, sessionId: $sessionId, llmProvider: $llmProvider, credentialId: $credentialId) {
      sessionId
      status
    }
  }
`;

const CHAT_STREAM_SUBSCRIPTION = gql`
  subscription ChatStream($sessionId: String!) {
    chatStream(sessionId: $sessionId) {
      sessionId
      type
      content
      node
    }
  }
`;

interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
    isStreaming?: boolean;
    thinkingContent?: string;
}

interface ChatSession {
    id: string;
    title: string;
    updatedAt: Date;
}



@Component({
    selector: 'app-ai-chat',
    standalone: true,
    imports: [CommonModule, FormsModule, ScrollingModule, MarkdownModule, NgIcon],
    templateUrl: './ai-chat.component.html',
    styleUrl: './ai-chat.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [provideIcons({ matAddRound, matSend, matChatRound })]
})
export class AiChatComponent implements OnInit, OnDestroy {
    @ViewChild('scrollContainer') private scrollContainer!: CdkVirtualScrollViewport;
    @ViewChild('chatWindow') private chatWindow!: ElementRef;
    @ViewChild('toggleBtn') private toggleBtn!: ElementRef;

    private apollo = inject(Apollo);
    private platformId = inject(PLATFORM_ID);
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private llmService = inject(LLMService);
    private authService = inject(AuthService);
    private cdr = inject(ChangeDetectorRef);

    isPageMode = signal(false);
    isOpen = signal(false);
    messages = signal<ChatMessage[]>([]);
    currentMessage = signal('');
    isLoading = signal(false);

    // Streaming signals
    isStreaming = signal(false);
    streamingContent = signal('');
    thinkingContent = signal('');
    currentStep = signal('');
    private streamSubscription: Subscription | null = null;
    /** Changes with each question and each session change. An answer with an old number is not for this view. */
    private streamSeq = 0;

    // Multi-session signals
    sessions = signal<ChatSession[]>([]);
    currentSessionId = signal<string | null>(null);
    isSidebarOpen = signal(true); // For page mode sidebar

    selectedCredentialId = signal<number | null>(null);
    userCredentials = signal<LLMCredentials[]>([]);
    searchTerm = signal('');
    filteredSessions = computed(() => this.sessions().filter(session =>
      session.title.toLowerCase().includes(this.searchTerm().toLowerCase())
    ));

    // Computed available providers based on credentials
    availableProviders = signal<{ id: string; name: string; credentialId?: number }[]>([]);

    updateAvailableProviders() {
        const creds = this.userCredentials();
        const providers = creds.map(c => ({
            id: c.provider,
            name: c.name ? `${c.name} (${c.provider})` : `${c.provider} (${c.modelName || 'Default'})`,
            credentialId: c.id
        }));
        this.availableProviders.set(providers);
    }

    isProviderAvailable(providerId: string): boolean {
        if (providerId === 'custom') return true;
        return this.userCredentials().some(c => c.provider === providerId);
    }

    trackByTimestamp(index: number, item: ChatMessage): any {
        return item.timestamp;
    }

    constructor() {
        // No more GSAP effects
    }

    ngOnInit() {
        this.route.data.subscribe(data => {
            if (data['mode'] === 'page') {
                this.isPageMode.set(true);
                this.isOpen.set(true);
            }
        });

        // Listen for query param changes to handle browser back/forward buttons
        this.route.queryParams.subscribe(params => {
            const sessionId = params['sessionId'];
            if (sessionId && sessionId !== this.currentSessionId()) {
                // If we have sessions loaded, select it, otherwise it will be handled by loadSessions
                if (this.sessions().length > 0) {
                    this.selectSession(sessionId, false); // false = don't update URL again
                }
            }
        });

        if (isPlatformBrowser(this.platformId) && this.authService.isAuthenticated()) {
            this.loadSessions();
            this.loadCredentials();
        }
    }

    async loadCredentials() {
        try {
            const creds = await this.llmService.getCredentials();
            this.userCredentials.set(Array.isArray(creds) ? creds : []);
            this.updateAvailableProviders();

            this.updateAvailableProviders();

            // Check for saved credential preference
            const savedCredentialId = localStorage.getItem('selected_llm_credential_id');

            // Select first available credential if none selected
            if (!this.selectedCredentialId()) {
                if (savedCredentialId) {
                    const id = Number(savedCredentialId);
                    // Verify the saved ID is still valid (in available providers)
                    const isValid = this.availableProviders().some(p => p.credentialId === id);
                    if (isValid) {
                        this.selectedCredentialId.set(id);
                    } else if (this.availableProviders().length > 0) {
                        this.selectedCredentialId.set(this.availableProviders()[0].credentialId || null);
                    }
                } else if (this.availableProviders().length > 0) {
                    this.selectedCredentialId.set(this.availableProviders()[0].credentialId || null);
                }
            }
        } catch (error) {
            console.error('Error loading credentials:', error);
        }
    }

    async loadSessions() {
        try {
            const result = await firstValueFrom(
                this.apollo.query<{ getUserChatSessions: ChatSession[] }>({
                    query: GET_USER_CHAT_SESSIONS,
                    fetchPolicy: 'network-only'
                })
            );
            this.sessions.set(result.data.getUserChatSessions);

            // Check URL for session ID
            const urlSessionId = this.route.snapshot.queryParams['sessionId'];

            if (urlSessionId) {
                const sessionExists = this.sessions().find(s => s.id === urlSessionId);
                if (sessionExists) {
                    this.selectSession(urlSessionId, false);
                    return;
                }
            }

            // If page mode and no session selected, select first one or create new
            if (this.isPageMode() && !this.currentSessionId() && this.sessions().length > 0) {
                this.selectSession(this.sessions()[0].id);
            }
        } catch (error) {
            console.error('Error loading sessions:', error);
        }
    }

    async selectSession(sessionId: string, updateUrl = true) {
        // If we're already on this session and not forcing a reload (e.g. initial load), do nothing
        if (this.currentSessionId() === sessionId && !this.messages().length) {
            // allow continue to load messages
        } else if (this.currentSessionId() === sessionId) {
            return;
        }

        this.stopStream();
        this.currentSessionId.set(sessionId);

        if (updateUrl) {
            this.router.navigate([], {
                relativeTo: this.route,
                queryParams: { sessionId },
                queryParamsHandling: 'merge',
                replaceUrl: true
            });
        }

        this.isLoading.set(true);
        try {
            const result = await firstValueFrom(
                this.apollo.query<{ getChatSessionHistory: any[] }>({
                    query: GET_CHAT_SESSION_HISTORY,
                    variables: { sessionId },
                    // Use network-only to ensure we don't get stale "fishy" data
                    fetchPolicy: 'network-only'
                })
            );

            // The user opened another session while this one loaded
            if (this.currentSessionId() !== sessionId) return;

            const history = result.data.getChatSessionHistory.map(msg => ({
                role: msg.role,
                content: msg.content,
                timestamp: new Date(msg.createdAt)
            }));
            this.messages.set(history);

            if (isPlatformBrowser(this.platformId)) {
                // Restore scroll position after render
                setTimeout(() => {
                    this.restoreScrollPosition(sessionId);
                }, 100);
            }
        } catch (error) {
            console.error('Error loading history:', error);
        } finally {
            if (this.currentSessionId() === sessionId) this.isLoading.set(false);
        }
    }

    async createNewSession() {
        this.stopStream();
        this.currentSessionId.set(null);
        this.messages.set([]);

        // Clear query param
        this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { sessionId: null },
            queryParamsHandling: 'merge'
        });

        if (this.isPageMode()) {
            // In page mode, we might want to immediately create a session or just clear the view
            // For now, let's just clear the view and let the first message create the session
        }
    }

    async deleteSession(sessionId: string, event: Event) {
        event.stopPropagation();
        if (!confirm('Are you sure you want to delete this chat?')) return;

        try {
            await firstValueFrom(
                this.apollo.mutate({
                    mutation: DELETE_CHAT_SESSION,
                    variables: { sessionId }
                })
            );
            await this.loadSessions();
            if (this.currentSessionId() === sessionId) {
                this.createNewSession();
            }
        } catch (error) {
            console.error('Error deleting session:', error);
        }
    }

    toggleChat() {
        this.isOpen.update(v => !v);
    }

    // Track scroll changes
    onScrollIndexChanged(index: number) {
        const sessionId = this.currentSessionId();
        if (sessionId && isPlatformBrowser(this.platformId)) {
            localStorage.setItem(`ai_chat_scroll_${sessionId}`, index.toString());
        }
    }

    restoreScrollPosition(sessionId: string) {
        if (!isPlatformBrowser(this.platformId) || !this.scrollContainer) return;

        const savedIndex = localStorage.getItem(`ai_chat_scroll_${sessionId}`);
        const totalItems = this.messages().length;

        if (savedIndex && totalItems > 0) {
            const index = parseInt(savedIndex, 10);
            // If the saved index is close to the bottom (within last 3 items), just scroll to bottom
            // This handles cases where user was reading latest messages
            if (index >= totalItems - 3) {
                this.scrollToBottom();
            } else {
                this.scrollContainer.scrollToIndex(index, 'smooth');
            }
        } else {
            this.scrollToBottom();
        }
    }

    scrollToBottom(): void {
        if (!isPlatformBrowser(this.platformId) || !this.scrollContainer) return;

        // Force check of viewport size in case of new content
        this.scrollContainer.checkViewportSize();

        setTimeout(() => {
            if (this.scrollContainer) {
                const totalItems = this.messages().length;
                if (totalItems > 0) {
                    // Method 1: Scroll to index (aligns to top)
                    // this.scrollContainer.scrollToIndex(totalItems - 1, 'smooth');

                    // Method 2: Scroll to max offset (tries to go to very bottom)
                    // We use a very large number to force it to the end of the spacer
                    this.scrollContainer.scrollToOffset(10000000, 'smooth'); // 10 million px

                    // Double check after animation to ensure we stuck the landing
                    setTimeout(() => {
                        this.scrollContainer.scrollToOffset(10000000, 'smooth');
                    }, 300);
                }
            }
        }, 100);
    }

    private addMessage(msg: ChatMessage) {
        this.messages.update(msgs => [...msgs, msg]);

        if (isPlatformBrowser(this.platformId)) {
            // Small delay to allow virtual scroll to render
            setTimeout(() => {
                this.scrollToBottom();
            }, 50);
        }
    }

    async sendMessage() {
        const message = this.currentMessage().trim();
        if (!message || this.isLoading() || this.isStreaming()) return;

        if (!this.selectedCredentialId()) {
            this.addMessage({
                role: 'assistant',
                content: `⚠️ You haven't selected an LLM provider. Please configure credentials in Settings > LLM Accounts.`,
                timestamp: new Date()
            });
            return;
        }

        // Add user message
        this.addMessage({
            role: 'user',
            content: message,
            timestamp: new Date()
        });

        this.currentMessage.set('');
        const seq = ++this.streamSeq;
        this.isLoading.set(true);
        this.isStreaming.set(true);
        this.streamingContent.set('');
        this.thinkingContent.set('');
        this.currentStep.set('');

        try {
            // Start the streaming chat
            const result = await firstValueFrom(
                this.apollo.mutate<{ startChatStream: { sessionId: string; status: string } }>({
                    mutation: START_CHAT_STREAM,
                    variables: {
                        message,
                        sessionId: this.currentSessionId(),
                        llmProvider: this.availableProviders().find(p => p.credentialId === Number(this.selectedCredentialId()))?.id,
                        credentialId: this.selectedCredentialId() ? Number(this.selectedCredentialId()) : undefined
                    }
                })
            );

            if (seq !== this.streamSeq) {
                // The server saves the answer in its session. Show a new session in the list.
                this.loadSessions();
                return;
            }

            if (result.data?.startChatStream) {
                const sessionId = result.data.startChatStream.sessionId;

                // Update session ID if this was a new session
                if (!this.currentSessionId()) {
                    this.currentSessionId.set(sessionId);
                    this.router.navigate([], {
                        relativeTo: this.route,
                        queryParams: { sessionId },
                        queryParamsHandling: 'merge',
                        replaceUrl: true
                    });
                    this.loadSessions();
                }

                // Subscribe to the chat stream
                this.streamSubscription = this.apollo.subscribe<{
                    chatStream: {
                        sessionId: string;
                        type: 'TOKEN' | 'THINKING' | 'UPDATE' | 'DONE' | 'ERROR';
                        content?: string;
                        node?: string;
                    }
                }>({
                    query: CHAT_STREAM_SUBSCRIPTION,
                    variables: { sessionId }
                }).subscribe({
                    next: (response) => {
                        const event = response.data?.chatStream;
                        if (!event) return;

                        switch (event.type) {
                            case 'TOKEN':
                                if (event.content) {
                                    this.streamingContent.update(c => c + event.content);
                                    this.scrollToBottom();
                                }
                                break;
                            case 'THINKING':
                                if (event.content) {
                                    this.thinkingContent.update(c => c + event.content);
                                }
                                break;
                            case 'UPDATE':
                                if (event.node) {
                                    this.currentStep.set(event.node);
                                }
                                break;
                            case 'DONE':
                                this.finalizeStreamingMessage(event.content || this.streamingContent());
                                break;
                            case 'ERROR':
                                console.error('Stream error:', event.content);
                                this.finalizeStreamingMessage('Sorry, I encountered an error processing your request.');
                                break;
                        }
                        // Trigger change detection for OnPush strategy
                        this.cdr.markForCheck();
                    },
                    error: (error) => {
                        console.error('Subscription error:', error);
                        this.finalizeStreamingMessage('Sorry, the connection was lost.');
                    }
                });
            }
        } catch (error) {
            console.error('Chat error:', error);
            if (seq !== this.streamSeq) return;
            this.addMessage({
                role: 'assistant',
                content: 'Sorry, I encountered an error processing your request.',
                timestamp: new Date()
            });
            this.isLoading.set(false);
            this.isStreaming.set(false);
        }
    }

    /** Leaves the running answer. The server still saves it in the history of its session. */
    private stopStream() {
        this.streamSeq++;
        this.streamSubscription?.unsubscribe();
        this.streamSubscription = null;
        this.isLoading.set(false);
        this.isStreaming.set(false);
        this.streamingContent.set('');
        this.thinkingContent.set('');
        this.currentStep.set('');
    }

    private finalizeStreamingMessage(content: string) {
        // Add the final message
        this.addMessage({
            role: 'assistant',
            content: content,
            timestamp: new Date(),
            thinkingContent: this.thinkingContent() || undefined
        });

        this.stopStream();

        // Trigger change detection
        this.cdr.markForCheck();
    }

    getStepLabel(step: string): string {
        const stepLabels: Record<string, string> = {
            'agent': '💬 Thinking...',
            'tools': '🔧 Using tools...',
            '__start__': '🚀 Starting...',
        };
        return stepLabels[step] || `⚙️ ${step}`;
    }

    /**
     * Format thinking content to make URLs clickable and improve readability
     */
    formatThinkingContent(content: string): string {
        if (!content) return '';

        // Convert URLs to clickable links
        const urlRegex = /(https?:\/\/[^\s\]"<>]+)/g;
        let formatted = content.replace(urlRegex, '<a href="$1" target="_blank" class="text-blue-500 hover:text-blue-700 underline break-all">$1</a>');

        // Try to detect and format JSON blocks
        try {
            // Look for JSON array patterns and format them
            const jsonArrayRegex = /\[\s*\{[\s\S]*?\}\s*\]/g;
            formatted = formatted.replace(jsonArrayRegex, (match) => {
                try {
                    const parsed = JSON.parse(match);
                    if (Array.isArray(parsed)) {
                        // Format as a simple list of results
                        return parsed.map((item: any, i: number) =>
                            `<div class="my-1 p-2 bg-white/50 dark:bg-black/20 rounded border-l-2 border-indigo-400">
                                <div class="font-medium">${i + 1}. ${item.title || 'Result'}</div>
                                ${item.link ? `<a href="${item.link}" target="_blank" class="text-blue-500 hover:text-blue-700 text-[10px] break-all">${item.link}</a>` : ''}
                                ${item.snippet ? `<div class="text-[10px] opacity-75 mt-1">${item.snippet.substring(0, 150)}...</div>` : ''}
                            </div>`
                        ).join('');
                    }
                } catch {
                    return match;
                }
                return match;
            });
        } catch {
            // If parsing fails, just return with URL links
        }

        return formatted;
    }

    /**
     * Copy message content to clipboard
     */
    copyToClipboard(content: string) {
        navigator.clipboard.writeText(content).then(() => {
            // Could use toast service here if available
        });
    }

    /**
     * Regenerate the AI response by re-sending the previous user message
     */
    regenerateResponse(messageIndex: number) {
        const msgs = this.messages();
        let userIndex = messageIndex - 1;
        while (userIndex >= 0 && msgs[userIndex].role !== 'user') userIndex--;
        if (userIndex < 0 || this.isLoading() || this.isStreaming()) return;

        // sendMessage adds the question again, so remove it together with the answer
        this.messages.set(msgs.slice(0, userIndex));
        this.currentMessage.set(msgs[userIndex].content);
        this.sendMessage();
    }

    /**
     * Use AI response content in post composer
     */
    useInComposer(content: string) {
        // Store content in sessionStorage for the composer to pick up
        sessionStorage.setItem('ai_chat_content', content);
        this.router.navigate(['/composer']);
    }

    onCredentialChange(id: number) {
        this.selectedCredentialId.set(id);
        if (isPlatformBrowser(this.platformId)) {
            localStorage.setItem('selected_llm_credential_id', id.toString());
        }
    }

    ngOnDestroy() {
        this.stopStream();
    }
}

