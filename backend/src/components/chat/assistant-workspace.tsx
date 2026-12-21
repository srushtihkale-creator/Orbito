'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  MessageSquare,
  Send,
  Square,
} from 'lucide-react';
import { api, ApiClientError, type ConversationDto } from '@/lib/api-client';
import {
  extractPendingConfirmation,
  hydrateStoredMessage,
  isMutatingToolSuccess,
  parseSseChunkLine,
  type ChatUiMessage,
} from '@/lib/chat-stream';
import { useAsyncData } from '@/lib/hooks';
import { cn } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/feedback';
import { useToast } from '@/components/ui/toast';
import { AssistantMessageContent } from '@/components/chat/assistant-message-content';
import { ConfirmationCard } from '@/components/chat/confirmation-card';
import { ConversationSidebar } from '@/components/chat/conversation-sidebar';
import { VoiceControls } from '@/components/chat/voice-button';

type MobileTab = 'conversations' | 'chat' | 'activity';

function speakText(text: string, lang: 'en-IN' | 'hi-IN') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors on unsupported environments.
  }
}

export function AssistantWorkspace() {
  const { notify } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatUiMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ConversationDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('chat');
  const [language, setLanguage] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [speakBack, setSpeakBack] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const convState = useAsyncData(
    (signal) => api.conversations.list(signal),
    [refreshTick],
  );
  const tasksState = useAsyncData(
    (signal) => api.tasks.list({ status: 'pending', limit: 25 }, signal),
    [refreshTick],
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streaming]);

  const loadConversation = async (id: string) => {
    abortRef.current?.abort();
    setStreaming(false);
    setSelectedId(id);
    setChatNotice(null);
    setLoadingMessages(true);
    setMobileTab('chat');
    try {
      const res = await api.conversations.get(id);
      setMessages(
        res.messages.map((message) => hydrateStoredMessage(message, res.confirmationStatuses)),
      );
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to load messages.', 'error');
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleNewConversation = () => {
    abortRef.current?.abort();
    setSelectedId(null);
    setMessages([]);
    setChatNotice(null);
    setMobileTab('chat');
  };

  const handleRename = async (id: string, title: string) => {
    try {
      await api.conversations.rename(id, { title });
      setRefreshTick((t) => t + 1);
      notify('Conversation renamed.', 'success');
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to rename conversation.', 'error');
    }
  };

  const handleDeleteConversation = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.conversations.delete(deleteTarget.id);
      if (selectedId === deleteTarget.id) {
        setSelectedId(null);
        setMessages([]);
      }
      setDeleteTarget(null);
      setRefreshTick((t) => t + 1);
      notify('Conversation deleted.', 'info');
    } catch (err) {
      notify(err instanceof ApiClientError ? err.message : 'Unable to delete conversation.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setStreaming(false);
  };

  const handleSend = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    const text = input.trim();
    if (!text || streaming) return;

    setInput('');
    setChatNotice(null);

    const userMsg: ChatUiMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
      tools: [],
    };
    const assistantId = `assistant-${Date.now()}`;
    const assistantMsg: ChatUiMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      tools: [],
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let shouldRefreshTasks = false;
    let finalAssistantText = '';

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          conversationId: selectedId ?? undefined,
          language,
        }),
      });

      const returnedConvId = response.headers.get('x-conversation-id');
      if (returnedConvId && returnedConvId !== selectedId) {
        setSelectedId(returnedConvId);
      }

      if (!response.ok) {
        let message = 'Assistant is currently unavailable.';
        let code = 'INTERNAL';
        try {
          const errJson = (await response.json()) as {
            error?: { code?: string; message?: string };
          };
          if (errJson?.error?.message) message = errJson.error.message;
          if (errJson?.error?.code) code = errJson.error.code;
        } catch {
          // Keep generic fallback.
        }
        if (code === 'MODEL_UNAVAILABLE') {
          setChatNotice(
            'The model provider is not configured on this server right now. Once an API key and AI_MODEL are set, live streaming chat and tool calling will work here.',
          );
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, error: message } : m)),
        );
        return;
      }

      if (!response.body) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, error: 'Empty response stream received.' } : m,
          ),
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const parsed = parseSseChunkLine(line);
          if (!parsed || parsed === 'DONE') continue;

          if (parsed.type === 'text-delta') {
            finalAssistantText += parsed.delta;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: m.text + parsed.delta } : m,
              ),
            );
          } else if (parsed.type === 'tool-input-available') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      tools: [
                        ...m.tools.filter((t) => t.toolCallId !== parsed.toolCallId),
                        {
                          toolCallId: parsed.toolCallId,
                          toolName: parsed.toolName,
                          args: parsed.input,
                          status: 'running',
                        },
                      ],
                    }
                  : m,
              ),
            );
          } else if (parsed.type === 'tool-output-available') {
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== assistantId) return m;
                return {
                  ...m,
                  tools: m.tools.map((t) => {
                    if (t.toolCallId !== parsed.toolCallId) return t;
                    if (isMutatingToolSuccess(t.toolName, parsed.output)) {
                      shouldRefreshTasks = true;
                    }
                    const failed =
                      typeof parsed.output === 'object' &&
                      parsed.output !== null &&
                      (parsed.output as { ok?: unknown }).ok === false;
                    return {
                      ...t,
                      result: parsed.output,
                      status: failed ? 'error' : 'success',
                    };
                  }),
                };
              }),
            );
          } else if (parsed.type === 'tool-output-error') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      tools: m.tools.map((t) =>
                        t.toolCallId === parsed.toolCallId
                          ? { ...t, status: 'error', errorText: parsed.errorText }
                          : t,
                      ),
                    }
                  : m,
              ),
            );
          } else if (parsed.type === 'error') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, error: parsed.errorText } : m,
              ),
            );
          }
        }
      }

      if (speakBack && finalAssistantText.trim()) {
        speakText(finalAssistantText.trim(), language);
      }
      if (shouldRefreshTasks || returnedConvId) {
        setRefreshTick((t) => t + 1);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.text
              ? { ...m, text: 'Response stopped.' }
              : m,
          ),
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, error: 'Connection lost while waiting for a response.' }
              : m,
          ),
        );
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Assistant</h1>
          <p className="mt-1 text-sm text-secondary">
            Manage tasks through conversation with delete confirmations and live task updates.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Assistant view tabs"
          className="flex rounded-md border border-border bg-surface p-0.5 lg:hidden"
        >
          {(
            [
              { id: 'conversations', label: 'Chats' },
              { id: 'chat', label: 'Chat' },
              { id: 'activity', label: 'Tasks' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab.id}
              onClick={() => setMobileTab(tab.id)}
              className={cn(
                'rounded-sm px-3 py-1.5 text-xs font-medium',
                mobileTab === tab.id ? 'bg-accent-soft text-accent' : 'text-secondary',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {chatNotice && (
        <div
          role="status"
          className="rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-xs leading-5 text-foreground"
        >
          {chatNotice}
        </div>
      )}

      <div className="grid min-h-[600px] gap-4 lg:h-[calc(100vh-195px)] lg:grid-cols-12">
        <Card
          className={cn(
            'overflow-hidden lg:col-span-3 lg:flex lg:flex-col',
            mobileTab === 'conversations' ? 'flex flex-col' : 'hidden',
          )}
        >
          <ConversationSidebar
            conversations={convState.data?.conversations ?? []}
            selectedId={selectedId}
            loading={convState.loading}
            onSelect={(id) => void loadConversation(id)}
            onCreate={handleNewConversation}
            onRename={handleRename}
            onDelete={(conv) => setDeleteTarget(conv)}
          />
        </Card>

        <Card
          className={cn(
            'flex flex-col overflow-hidden lg:col-span-6 lg:flex',
            mobileTab === 'chat' ? 'flex' : 'hidden',
          )}
        >
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {loadingMessages ? (
              <p className="py-10 text-center text-xs text-secondary">Loading conversation…</p>
            ) : messages.length === 0 ? (
              <EmptyState
                icon={<MessageSquare className="h-5 w-5" aria-hidden="true" />}
                title="Start a conversation"
                description="Ask in English or Hinglish to list, create, update, complete, or safely delete tasks."
                className="py-14"
              />
            ) : (
              <div className="space-y-4">
                {messages.map((msg) => {
                  const confirmations =
                    msg.role === 'assistant'
                      ? msg.tools.flatMap((tool) => {
                          const pending = extractPendingConfirmation(tool.result);
                          return pending
                            ? [{ ...pending, initialStatus: tool.confirmationStatus }]
                            : [];
                        })
                      : [];

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        'flex flex-col',
                        msg.role === 'user' ? 'items-end' : 'items-start',
                      )}
                    >
                      <div
                        className={cn(
                          'max-w-[88%] rounded-lg px-3.5 py-2.5 text-sm leading-6',
                          msg.role === 'user'
                            ? 'bg-accent text-white'
                            : 'border border-border bg-muted/50 text-foreground',
                        )}
                      >
                        {msg.role === 'user' ? (
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        ) : msg.text ? (
                          <AssistantMessageContent
                            text={msg.text}
                            hasConfirmation={confirmations.length > 0}
                          />
                        ) : msg.error ? null : streaming ? (
                          <span className="text-xs text-secondary">Thinking…</span>
                        ) : null}

                        {msg.error && (
                          <p className="text-xs text-danger" role="alert">
                            {msg.error}
                          </p>
                        )}

                        {confirmations.map((confirmation) => (
                          <ConfirmationCard
                            key={confirmation.confirmationId}
                            confirmationId={confirmation.confirmationId}
                            summary={confirmation.summary}
                            initialStatus={confirmation.initialStatus}
                            onResolved={(_outcome, message) => {
                              notify(message, 'info');
                              setRefreshTick((t) => t + 1);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => void handleSend(event)}
            className="border-t border-border bg-surface p-3.5"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <VoiceControls
                language={language}
                onLanguageChange={setLanguage}
                onTranscript={(transcript) =>
                  setInput((prev) => (prev ? `${prev} ${transcript}` : transcript))
                }
                speakBackEnabled={speakBack}
                onToggleSpeakBack={() => setSpeakBack((prev) => !prev)}
              />
            </div>
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Ask about your tasks… (Enter to send, Shift+Enter for new line)"
                aria-label="Message assistant"
                className="min-h-[44px] flex-1 resize-none rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-secondary/75 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {streaming ? (
                <Button type="button" variant="outline" onClick={handleStop} aria-label="Stop response">
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Stop
                </Button>
              ) : (
                <Button type="submit" disabled={!input.trim()} aria-label="Send message">
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Send
                </Button>
              )}
            </div>
          </form>
        </Card>

        <Card
          className={cn(
            'overflow-hidden lg:col-span-3 lg:flex lg:flex-col',
            mobileTab === 'activity' ? 'flex flex-col' : 'hidden',
          )}
        >
          <div className="flex items-center gap-1.5 border-b border-border px-3.5 py-3">
            <CheckSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-secondary">
              Pending Tasks
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto">
            {(tasksState.data?.tasks ?? []).length === 0 ? (
              <EmptyState
                icon={<CheckSquare className="h-5 w-5" aria-hidden="true" />}
                title="No pending tasks"
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-border p-3">
                {(tasksState.data?.tasks ?? []).map((task) => (
                  <li key={task.id} className="py-2.5 first:pt-1 last:pb-1">
                    <p className="truncate text-xs font-medium text-foreground">{task.title}</p>
                    <p className="mt-0.5 text-[11px] text-secondary">{task.priority}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConversation}
        title="Delete conversation?"
        description="This permanently removes the conversation and its saved messages."
        confirmLabel="Delete"
        destructive
        loading={deleting}
      />
    </div>
  );
}
