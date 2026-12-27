import { Box, Table, type TableProps } from '@mantine/core';

const PINNED_BOX = {
  maxHeight: 'calc(100dvh - var(--app-shell-header-offset, 3.5rem) - 2rem)',
  overflow: 'auto',
} as const;

export function PinnedTable({
  scrollName,
  ...table
}: TableProps & { readonly scrollName: string }) {
  return (
    <Box data-scroll={scrollName} style={PINNED_BOX}>
      <Table {...table} stickyHeader />
    </Box>
  );
}
