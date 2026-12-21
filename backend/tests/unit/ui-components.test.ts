// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/dashboard/stat-card';
import { TimerRing } from '@/components/focus/timer-ring';
import { WeeklyOverviewChart } from '@/components/dashboard/weekly-overview-chart';
import { KanbanBoard } from '@/components/tasks/kanban-board';
import type { TaskDto } from '@/lib/api-client';

afterEach(() => {
  cleanup();
});

const sampleTasks: TaskDto[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    userId: 'u1',
    title: 'Write documentation',
    description: 'Cover API routes',
    completed: false,
    completedAt: null,
    parentTaskId: null,
    sortOrder: 0,
    dueDate: null,
    priority: 'HIGH',
    createdAt: '2026-12-19T08:00:00.000Z',
    updatedAt: '2026-12-19T08:00:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    userId: 'u1',
    title: 'Verify migrations',
    description: null,
    completed: true,
    completedAt: '2026-12-19T09:00:00.000Z',
    parentTaskId: null,
    sortOrder: 0,
    dueDate: null,
    priority: 'MEDIUM',
    createdAt: '2026-12-19T07:00:00.000Z',
    updatedAt: '2026-12-19T09:00:00.000Z',
  },
];

describe('Orbito UI components', () => {
  it('renders Button loading state with aria-busy and disabled attribute', () => {
    render(React.createElement(Button, { loading: true }, 'Save'));
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn.hasAttribute('disabled')).toBe(true);
    expect(btn.getAttribute('aria-busy')).toBe('true');
  });

  it('renders StatCard metric value and label', () => {
    render(
      React.createElement(StatCard, {
        icon: React.createElement('span', null, 'I'),
        label: 'Total tasks',
        value: 4,
        sublabel: '1 overdue',
      }),
    );
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('Total tasks · 1 overdue')).toBeTruthy();
  });

  it('renders TimerRing with accessible timer role and clock readout', () => {
    render(
      React.createElement(TimerRing, {
        secondsRemaining: 125,
        totalSeconds: 1500,
        label: 'Focus',
      }),
    );
    const timer = screen.getByRole('timer');
    expect(timer.getAttribute('aria-label')).toBe('Focus: 02:05 remaining');
    expect(screen.getByText('02:05')).toBeTruthy();
  });

  it('renders WeeklyOverviewChart accessible summary and total', () => {
    render(
      React.createElement(WeeklyOverviewChart, {
        trend: [
          { date: '2026-12-18', completedCount: 2 },
          { date: '2026-12-19', completedCount: 3 },
        ],
        loading: false,
        error: null,
        onRetry: vi.fn(),
      }),
    );
    expect(screen.getByText('5 tasks completed in the last 7 days')).toBeTruthy();
    expect(screen.getByRole('img')).toBeTruthy();
  });

  it('renders KanbanBoard Pending and Completed columns and invokes toggle handler', () => {
    const onToggle = vi.fn();
    const onEdit = vi.fn();
    render(
      React.createElement(KanbanBoard, {
        tasks: sampleTasks,
        busyId: null,
        onToggleComplete: onToggle,
        onEdit,
      }),
    );
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('Write documentation')).toBeTruthy();
    expect(screen.getByText('Verify migrations')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Done/i }));
    expect(onToggle).toHaveBeenCalledWith(sampleTasks[0]);
  });
});
