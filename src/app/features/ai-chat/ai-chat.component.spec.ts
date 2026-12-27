import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Apollo } from 'apollo-angular';
import { of, Subject } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { LLMService } from '../../services/llm.service';
import { AiChatComponent } from './ai-chat.component';

describe('AiChatComponent', () => {
  let stream: Subject<unknown>;
  let start: Subject<unknown>;
  let chat: AiChatComponent;

  beforeEach(() => {
    stream = new Subject();
    start = new Subject();
    const apollo = {
      query: ({ variables }: { variables?: { sessionId: string } }) =>
        of({
          data: variables
            ? { getChatSessionHistory: [{ role: 'user', content: `history of ${variables.sessionId}`, createdAt: 0 }] }
            : { getUserChatSessions: [] },
        }),
      mutate: () => start,
      subscribe: () => stream,
    };
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: Apollo, useValue: apollo },
        { provide: Router, useValue: { navigate: () => undefined } },
        { provide: ActivatedRoute, useValue: { data: of({}), queryParams: of({}), snapshot: { queryParams: {} } } },
        { provide: LLMService, useValue: {} },
        { provide: AuthService, useValue: { isAuthenticated: () => false } },
      ],
    });
    TestBed.overrideComponent(AiChatComponent, { set: { template: '', imports: [] } });
    chat = TestBed.createComponent(AiChatComponent).componentInstance;
    chat.selectedCredentialId.set(1);
  });

  const texts = () => chat.messages().map((m) => m.content);
  const settle = () => new Promise((r) => setTimeout(r));
  const ask = async (text: string, sessionId: string) => {
    chat.currentSessionId.set(sessionId);
    chat.currentMessage.set(text);
    chat.sendMessage();
    start.next({ data: { startChatStream: { sessionId, status: 'started' } } });
    await settle();
  };

  it('shows the answer in its own session', async () => {
    await ask('hi', 's1');
    stream.next({ data: { chatStream: { type: 'DONE', content: 'answer' } } });
    expect(texts()).toEqual(['hi', 'answer']);
    expect(chat.isStreaming()).toBeFalse();
  });

  it('does not show a late answer in another session', async () => {
    await ask('hi', 's1');
    await chat.selectSession('s2', false);
    stream.next({ data: { chatStream: { type: 'DONE', content: 'answer' } } });
    expect(texts()).toEqual(['history of s2']);
    expect(chat.isStreaming()).toBeFalse();
  });

  it('does not open a stream when the user leaves before the server starts', async () => {
    chat.currentSessionId.set('s1');
    chat.currentMessage.set('hi');
    chat.sendMessage();
    await chat.selectSession('s2', false);
    start.next({ data: { startChatStream: { sessionId: 's1', status: 'started' } } });
    await settle();
    expect(stream.observed).toBeFalse();
    expect(texts()).toEqual(['history of s2']);
  });

  it('regenerate shows the question once', async () => {
    await ask('hi', 's1');
    stream.next({ data: { chatStream: { type: 'DONE', content: 'old' } } });
    chat.regenerateResponse(1);
    expect(texts()).toEqual(['hi']);
    expect(chat.isStreaming()).toBeTrue();
  });
});
