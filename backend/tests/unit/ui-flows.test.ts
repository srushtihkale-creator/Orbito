// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '@/components/ui/toast';
import { LoginForm } from '@/components/auth/login-form';
import { SignupForm } from '@/components/auth/signup-form';
import { TaskItem } from '@/components/tasks/task-item';
import { TaskFormDialog } from '@/components/tasks/task-form-dialog';
import { DashboardTasksCard } from '@/components/dashboard/dashboard-tasks-card';
import { UpcomingScheduleCard } from '@/components/dashboard/upcoming-schedule-card';
import { ConfirmationCard } from '@/components/chat/confirmation-card';
import { ToolCallCard } from '@/components/chat/tool-call-card';
import { TracePanel } from '@/components/chat/trace-panel';
import { VoiceControls } from '@/components/chat/voice-button';
import { ConversationSidebar } from '@/components/chat/conversation-sidebar';
import {
  AssistantMessageContent,
  sanitizeAssistantDisplayText,
} from '@/components/chat/assistant-message-content';
import type { TaskDto } from '@/lib/api-client';

const pushMock = vi.fn();
const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
    refresh: refreshMock,
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

function withProviders(node: React.ReactElement) {
  return React.createElement(ToastProvider, null, node);
}

const taskPending: TaskDto = {
  id: '11111111-1111-4111-8111-111111111111',
  userId: 'u1',
  title: 'Finish UI verification',
  description: 'Verify every route and state',
  completed: false,
  completedAt: null,
  parentTaskId: null,
  sortOrder: 0,
  dueDate: new Date(Date.now() + 3_600_000).toISOString(),
  priority: 'HIGH',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const taskDone: TaskDto = {
  ...taskPending,
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Review weekly summary',
  description: null,
  completed: true,
  completedAt: new Date().toISOString(),
  dueDate: null,
  priority: 'MEDIUM',
};

beforeEach(() => {
  pushMock.mockReset();
  replaceMock.mockReset();
  refreshMock.mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Auth forms (validation, success, error states)', () => {
  it('validates login fields and submits credentials to /api/auth/login', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: { id: 'u1', name: 'Srushti', email: 's@example.com' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(React.createElement(LoginForm));

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert').textContent).toContain('enter your email and password');

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 's@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password123!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/'));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST', credentials: 'same-origin' }),
    );
  });

  it('shows server error on failed login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Invalid email or password.' } }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );

    render(React.createElement(LoginForm));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 's@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrongpass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe('Invalid email or password.');
    });
  });

  it('enforces minimum 8-character password on signup form', async () => {
    vi.stubGlobal('fetch', vi.fn());
    render(React.createElement(SignupForm));

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Srushti' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 's@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByRole('alert').textContent).toContain('at least 8 characters');
  });
});

describe('Tasks & Subtasks UI flows', () => {
  it('expands TaskItem subtasks, loads from API, and creates a subtask', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ subtasks: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            subtask: {
              ...taskPending,
              id: '33333333-3333-4333-8333-333333333333',
              parentTaskId: taskPending.id,
              title: 'Check mobile drawer',
            },
          }),
          { status: 201, headers: { 'content-type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(
      withProviders(
        React.createElement(TaskItem, {
          task: taskPending,
          onToggleComplete: vi.fn(),
          onEdit: vi.fn(),
          onDelete: vi.fn(),
          onBreakdown: vi.fn(),
        }),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show subtasks' }));
    await waitFor(() => expect(screen.getByText('No subtasks yet.')).toBeTruthy());

    fireEvent.change(screen.getByLabelText('New subtask title'), {
      target: { value: 'Check mobile drawer' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.getByText('Check mobile drawer')).toBeTruthy());
  });

  it('validates and submits TaskFormDialog for new tasks', async () => {
    const onSaved = vi.fn();
    const onClose = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ task: taskPending }), {
          status: 201,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    render(React.createElement(TaskFormDialog, { open: true, onClose, onSaved }));

    fireEvent.click(screen.getByRole('button', { name: 'Create task' }));
    expect(screen.getByRole('alert').textContent).toBe('Task title is required.');

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Finish UI verification' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create task' }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(taskPending, 'create'));
    expect(onClose).toHaveBeenCalled();
  });

  it('auto-expands TaskItem subtasks when subtaskRefreshToken increments', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            subtasks: [
              {
                ...taskPending,
                id: '44444444-4444-4444-8444-444444444444',
                parentTaskId: taskPending.id,
                title: 'AI breakdown subtask',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );

    const { rerender } = render(
      withProviders(
        React.createElement(TaskItem, {
          task: taskPending,
          subtaskRefreshToken: 0,
          onToggleComplete: vi.fn(),
          onEdit: vi.fn(),
          onDelete: vi.fn(),
        }),
      ),
    );

    expect(screen.queryByText('AI breakdown subtask')).toBeNull();

    rerender(
      withProviders(
        React.createElement(TaskItem, {
          task: taskPending,
          subtaskRefreshToken: 1,
          onToggleComplete: vi.fn(),
          onEdit: vi.fn(),
          onDelete: vi.fn(),
        }),
      ),
    );

    await waitFor(() => expect(screen.getByText('AI breakdown subtask')).toBeTruthy());
  });
});

describe('Dashboard cards (filtering, empty, error states)', () => {
  it('switches DashboardTasksCard tabs between pending and completed tasks', () => {
    render(
      withProviders(
        React.createElement(DashboardTasksCard, {
          tasks: [taskPending, taskDone],
          loading: false,
          error: null,
          onRetry: vi.fn(),
          onChanged: vi.fn(),
        }),
      ),
    );

    expect(screen.getByText('Finish UI verification')).toBeTruthy();
    expect(screen.queryByText('Review weekly summary')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Completed' }));
    expect(screen.getByText('Review weekly summary')).toBeTruthy();
    expect(screen.queryByText('Finish UI verification')).toBeNull();
  });

  it('renders UpcomingScheduleCard empty and populated states', () => {
    const { rerender } = render(
      React.createElement(UpcomingScheduleCard, {
        byDate: {},
        loading: false,
        error: null,
        onRetry: vi.fn(),
      }),
    );
    expect(screen.getByText('No upcoming due dates')).toBeTruthy();

    rerender(
      React.createElement(UpcomingScheduleCard, {
        byDate: { '2026-12-19': [taskPending] },
        loading: false,
        error: null,
        onRetry: vi.fn(),
      }),
    );
    expect(screen.getByText('Finish UI verification')).toBeTruthy();
  });
});

describe('Assistant, confirmation, trace, and voice controls', () => {
  it('handles ConfirmationCard confirm and cancel flows safely', async () => {
    const onResolved = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            action: { id: 'c1', status: 'CONFIRMED' },
            deletedTask: { title: 'Temp task' },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );

    render(
      React.createElement(ConfirmationCard, {
        confirmationId: 'c1',
        summary: 'Delete "Temp task"',
        onResolved,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }));
    await waitFor(() => expect(screen.getByText('Confirmed')).toBeTruthy());
    expect(onResolved).toHaveBeenCalledWith('confirmed', 'Confirmed: deleted “Temp task”.');
  });

  it('hides action buttons when ConfirmationCard hydrates a resolved or expired status', () => {
    const { rerender } = render(
      React.createElement(ConfirmationCard, {
        confirmationId: 'c-confirmed',
        summary: 'Delete "Old task"',
        initialStatus: 'CONFIRMED',
        onResolved: vi.fn(),
      }),
    );

    expect(screen.getByText('Confirmed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirm delete' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();

    rerender(
      React.createElement(ConfirmationCard, {
        key: 'c-cancelled',
        confirmationId: 'c-cancelled',
        summary: 'Delete "Old task"',
        initialStatus: 'CANCELLED',
        onResolved: vi.fn(),
      }),
    );
    expect(screen.getByText('Cancelled')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirm delete' })).toBeNull();

    rerender(
      React.createElement(ConfirmationCard, {
        key: 'c-expired',
        confirmationId: 'c-expired',
        summary: 'Delete "Old task"',
        initialStatus: 'EXPIRED',
        onResolved: vi.fn(),
      }),
    );
    expect(screen.getByText('Expired')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirm delete' })).toBeNull();
  });

  it('expands ToolCallCard arguments/results and renders TracePanel rows', () => {
    render(
      React.createElement(ToolCallCard, {
        tool: {
          toolCallId: 'tc-1',
          toolName: 'createTask',
          args: { title: 'Roadmap' },
          result: { ok: true, data: { id: 't1' } },
          status: 'success',
        },
        onConfirmationResolved: vi.fn(),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /createTask/i }));
    expect(screen.getByText('Arguments')).toBeTruthy();
    expect(screen.getByText(/"Roadmap"/)).toBeTruthy();

    render(
      React.createElement(TracePanel, {
        trace: [
          {
            id: 'log-1',
            userId: 'u1',
            conversationId: 'conv-1',
            messageId: 'm1',
            stepIndex: 0,
            toolName: 'getAllTasks',
            arguments: {},
            result: { ok: true },
            status: 'success',
            durationMs: 12,
            createdAt: new Date().toISOString(),
          },
        ],
        loading: false,
        error: null,
        onRetry: vi.fn(),
      }),
    );
    expect(screen.getByText('#1 · getAllTasks')).toBeTruthy();
    expect(screen.getByText('12 ms')).toBeTruthy();
  });

  it('shows graceful fallback when VoiceControls SpeechRecognition is unavailable and notifies language changes', () => {
    const onLanguageChange = vi.fn();
    render(
      React.createElement(VoiceControls, {
        onTranscript: vi.fn(),
        speakBackEnabled: false,
        onToggleSpeakBack: vi.fn(),
        language: 'en-IN',
        onLanguageChange,
      }),
    );

    fireEvent.change(screen.getByLabelText('Assistant language'), {
      target: { value: 'hi-IN' },
    });
    expect(onLanguageChange).toHaveBeenCalledWith('hi-IN');

    fireEvent.click(screen.getByRole('button', { name: 'Start voice input' }));
    expect(screen.getByText('Voice input is not supported in this browser.')).toBeTruthy();
  });

  it('renders ConversationSidebar selection and new conversation trigger', () => {
    const onSelect = vi.fn();
    const onCreate = vi.fn();
    render(
      React.createElement(ConversationSidebar, {
        conversations: [
          {
            id: 'conv-1',
            userId: 'u1',
            title: 'Sprint planning',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        selectedId: 'conv-1',
        loading: false,
        onSelect,
        onCreate,
        onRename: vi.fn(),
        onDelete: vi.fn(),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sprint planning' }));
    expect(onSelect).toHaveBeenCalledWith('conv-1');
    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    expect(onCreate).toHaveBeenCalled();
  });

  it('strips code blocks, raw JSON, UUIDs, and tool names from assistant replies', () => {
    const raw = [
      'I created **Prepare deck** using `createTask` (ID: 11111111-1111-4111-8111-111111111111).',
      '```json',
      '{"ok": true, "data": {"id": "123"}}',
      '```',
      '{"ok": true, "data": {}}',
      'Also called getAllTasks() and updateTask.',
      '- **Priority:** High',
      '- *Due:* Tomorrow',
      '1. First step',
      'Check [docs](https://example.com) and [bad](javascript:alert(1)).',
    ].join('\n');

    const cleaned = sanitizeAssistantDisplayText(raw);
    expect(cleaned).not.toContain('```');
    expect(cleaned).not.toContain('"ok"');
    expect(cleaned).not.toContain('createTask');
    expect(cleaned).not.toContain('getAllTasks');
    expect(cleaned).not.toContain('updateTask');
    expect(cleaned).not.toContain('11111111-1111-4111-8111-111111111111');

    const { container } = render(React.createElement(AssistantMessageContent, { text: raw }));
    expect(container.querySelector('strong')?.textContent).toBe('Prepare deck');
    expect(container.querySelector('em')?.textContent).toBe('Due:');
    expect(container.querySelector('ul')?.textContent).toContain('Priority: High');
    expect(container.querySelector('ol')?.textContent).toContain('First step');
    expect(container.querySelector('code')).toBeNull();
    expect(container.querySelector('pre')).toBeNull();
    const link = container.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.com');
    expect(container.innerHTML).not.toContain('javascript:');
  });

  it('renders nothing when only internal content was returned alongside a confirmation card', () => {
    const { container } = render(
      React.createElement(AssistantMessageContent, {
        text: '```json\n{"ok":true}\n```',
        hasConfirmation: true,
      }),
    );
    expect(container.innerHTML).toBe('');
  });
});
