'use client';

import { useState } from 'react';
import { MessageSquare, Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import type { ConversationDto } from '@/lib/api-client';
import { cn } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/form-controls';
import { Skeleton } from '@/components/ui/feedback';

export function ConversationSidebar({
  conversations,
  selectedId,
  loading,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: {
  conversations: ConversationDto[];
  selectedId: string | null;
  loading: boolean;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDelete: (conv: ConversationDto) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const commitRename = async (id: string) => {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setSaving(true);
    try {
      await onRename(id, trimmed);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border p-3.5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-secondary">
          Conversations
        </h2>
        <Button size="sm" variant="secondary" onClick={onCreate} className="h-7 px-2.5 text-xs">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="space-y-2 p-2">
            {[0, 1, 2].map((idx) => (
              <Skeleton key={idx} className="h-9 w-full" />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare className="mx-auto mb-2 h-5 w-5 text-secondary" aria-hidden="true" />
            <p className="text-xs text-secondary">No conversations yet.</p>
          </div>
        ) : (
          <ul className="space-y-1">
            {conversations.map((conv) => {
              const active = conv.id === selectedId;
              const isEditing = editingId === conv.id;

              return (
                <li
                  key={conv.id}
                  className={cn(
                    'group rounded-md transition-colors',
                    active ? 'bg-accent-soft' : 'hover:bg-muted',
                  )}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 p-1.5">
                      <Input
                        value={draftTitle}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') void commitRename(conv.id);
                          if (event.key === 'Escape') setEditingId(null);
                        }}
                        aria-label="Conversation title"
                        className="h-7 text-xs"
                        autoFocus
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        disabled={saving}
                        onClick={() => void commitRename(conv.id)}
                        aria-label="Save title"
                      >
                        <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                      >
                        <X className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1 px-2.5 py-2">
                      <button
                        type="button"
                        onClick={() => onSelect(conv.id)}
                        className={cn(
                          'min-w-0 flex-1 truncate text-left text-xs font-medium',
                          active ? 'text-accent' : 'text-foreground',
                        )}
                      >
                        {conv.title || 'Untitled conversation'}
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setDraftTitle(conv.title || '');
                            setEditingId(conv.id);
                          }}
                          aria-label={`Rename "${conv.title || 'conversation'}"`}
                          className="rounded-sm p-1 text-secondary hover:bg-surface hover:text-foreground"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(conv)}
                          aria-label={`Delete "${conv.title || 'conversation'}"`}
                          className="rounded-sm p-1 text-secondary hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
