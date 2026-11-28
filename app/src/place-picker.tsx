import React, { useState } from 'react';
import { useApp } from './context';
import { Action, Chip, Row, Stack, Txt, c } from './ui';
import type { Place } from './types';
export function PlacePicker({
  label,
  value,
  onChange,
  options,
  optional = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options?: Place[];
  optional?: boolean;
}) {
  const { place, places, t } = useApp(),
    [open, setOpen] = useState(false);
  return (
    <Stack gap={7}>
      <Txt size={14} bold>
        {label}
      </Txt>
      <Action
        tone="light"
        icon="location-outline"
        endIcon={open ? 'chevron-up' : 'chevron-down'}
        label={value ? place(value) : t('Bina seç', 'Choose a building')}
        onPress={() => setOpen(!open)}
        style={{ alignSelf: 'flex-start' }}
      />
      {open && (
        <Row wrap>
          {optional && (
            <Chip
              label={t('Bilinmiyor', 'Unknown')}
              onPress={() => {
                onChange('');
                setOpen(false);
              }}
            />
          )}
          {(options || places).map((p) => (
            <Chip
              key={p.id}
              active={p.id === value}
              label={place(p.id)}
              onPress={() => {
                onChange(p.id);
                setOpen(false);
              }}
            />
          ))}
        </Row>
      )}
    </Stack>
  );
}
