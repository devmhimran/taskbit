'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from 'use-debounce';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { searchUsers } from '@/server/user/user';
import type { StickyNoteAssignee } from '@/server/types/sticky-note-type';

interface Props {
  selectedUsers: StickyNoteAssignee[];
  onChange: (users: StickyNoteAssignee[]) => void;
  disabled?: boolean;
}

export function StickyNoteAssignDropdown({
  selectedUsers,
  onChange,
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery] = useDebounce(query, 300);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['sticky-note-user-search', debouncedQuery],
    queryFn: () => searchUsers(debouncedQuery),
    enabled: open,
  });

  const selectedIds = new Set(selectedUsers.map((u) => u.id));

  const toggleUser = (user: StickyNoteAssignee) => {
    if (selectedIds.has(user.id)) {
      onChange(selectedUsers.filter((u) => u.id !== user.id));
    } else {
      onChange([...selectedUsers, user]);
    }
  };

  const buttonLabel =
    selectedUsers.length === 0
      ? 'No assignees (optional)'
      : selectedUsers.length === 1
        ? `${selectedUsers[0].name} (${selectedUsers[0].role})`
        : `${selectedUsers.length} assignees selected`;

  return (
    <div className='space-y-2'>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type='button'
            variant='outline'
            role='combobox'
            aria-expanded={open}
            disabled={disabled}
            className='w-full justify-between font-normal'
          >
            <span className='truncate'>{buttonLabel}</span>
            <ChevronsUpDown className='ml-2 h-4 w-4 shrink-0 opacity-50' />
          </Button>
        </PopoverTrigger>
        <PopoverContent className='w-72 p-2' align='start'>
          <div className='flex items-center gap-1 pb-2'>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search name or email...'
              aria-label='Search assignees'
              className='h-8'
            />
            {selectedUsers.length > 0 && (
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='h-8 w-8 shrink-0'
                aria-label='Clear all assignees'
                title='Clear all'
                onClick={() => onChange([])}
              >
                <X className='h-4 w-4' />
              </Button>
            )}
          </div>
          <div
            className='max-h-48 space-y-0.5 overflow-y-auto'
            role='listbox'
            aria-multiselectable='true'
          >
            {isLoading ? (
              <p className='py-3 text-center text-xs text-muted-foreground'>
                Searching...
              </p>
            ) : users.length === 0 ? (
              <p className='py-3 text-center text-xs text-muted-foreground'>
                No matching users
              </p>
            ) : (
              users.map((u) => {
                const isSelected = selectedIds.has(u.id);
                return (
                  <button
                    key={u.id}
                    type='button'
                    role='option'
                    aria-selected={isSelected}
                    onClick={() =>
                      toggleUser({
                        id: u.id,
                        name: u.name,
                        email: u.email,
                        role: u.role,
                      })
                    }
                    className='flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-accent'
                  >
                    <div className='min-w-0'>
                      <p className='truncate font-medium'>{u.name}</p>
                      <p className='truncate text-xs text-muted-foreground'>
                        {u.email} · {u.role}
                      </p>
                    </div>
                    {isSelected && (
                      <Check className='h-4 w-4 shrink-0 text-primary' />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>

      {selectedUsers.length > 0 && (
        <div className='flex flex-wrap gap-1.5'>
          {selectedUsers.map((u) => (
            <Badge
              key={u.id}
              variant='secondary'
              className='gap-1 pr-1 text-xs font-normal'
            >
              <span>{u.name}</span>
              <button
                type='button'
                disabled={disabled}
                aria-label={`Remove ${u.name}`}
                onClick={() =>
                  onChange(selectedUsers.filter((item) => item.id !== u.id))
                }
                className='rounded-full p-0.5 hover:bg-black/15'
              >
                <X className='h-3 w-3' />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
