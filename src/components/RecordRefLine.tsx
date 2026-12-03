import { Anchor, Text, type MantineFontSize } from '@mantine/core';
import { Link } from 'react-router';

type Props = {
  readonly label: string;
  readonly text: string;
  readonly to: string;
  readonly fz?: MantineFontSize | number;
};

export function RecordRefLine({ label, text, to, fz = 'xs' }: Props) {
  return (
    <Text fz={fz} c="dimmed" truncate title={`${label}: ${text}`}>
      {label}:{' '}
      <Anchor component={Link} to={to} inherit onClick={(e) => e.stopPropagation()}>
        {text}
      </Anchor>
    </Text>
  );
}
